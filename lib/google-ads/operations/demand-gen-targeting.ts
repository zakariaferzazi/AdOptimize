import { invalidArgument, notFound, unsupported } from '@/lib/mcp/errors';
import { DEMAND_GEN_CHANNEL_FIELDS, DEMAND_GEN_CHANNELS, demandGenChannelControls } from '../demand-gen';
import { runGaql, type GoogleAdsContext } from '../gaql';
import { customerPath, reasonProperty, type OperationDescriptor } from './types';

const channelPath = 'demandGenAdGroupSettings.channelControls';
const gaqlChannelPath = 'ad_group.demand_gen_ad_group_settings.channel_controls';
const channelFlags = Object.values(DEMAND_GEN_CHANNEL_FIELDS);
const adGroupIdProperty = { type: 'string' as const, description: 'Demand Gen ad group ID from list_ad_groups, not the campaign ID.' };

function numericId(value: unknown, field: string) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) throw invalidArgument(`${field} must be a numeric Google Ads ID.`);
  return value;
}

export async function readTarget(context: GoogleAdsContext, adGroupId: string) {
  const [row] = await runGaql(context, `
    SELECT ad_group.id, ad_group.name, ad_group.status, ad_group.audience_setting.use_audience_grouped,
           ad_group.optimized_targeting_enabled, campaign.id, campaign.name, campaign.status,
           campaign.advertising_channel_type, ${gaqlChannelPath}.channel_config, ${gaqlChannelPath}.channel_strategy,
           ${channelFlags.map((flag) => `${gaqlChannelPath}.selected_channels.${flag.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)}`).join(', ')}
    FROM ad_group WHERE ad_group.id = ${adGroupId} AND ad_group.status != 'REMOVED' AND campaign.status != 'REMOVED'
  `, { cacheTtlMs: 0 });
  if (!row) return undefined;
  const channel = row.campaign?.advertisingChannelType;
  if (channel !== 'DEMAND_GEN') throw unsupported('These targeting settings apply only to Demand Gen ad groups.');
  const controls = row.adGroup?.demandGenAdGroupSettings?.channelControls;
  let channelMode: string | undefined;
  let channels: string[] | undefined;
  if (controls?.channelConfig === 'SELECTED_CHANNELS') {
    channelMode = 'SELECTED_CHANNELS';
    channels = DEMAND_GEN_CHANNELS.filter((key) => controls.selectedChannels?.[DEMAND_GEN_CHANNEL_FIELDS[key]] === true);
  } else if (controls?.channelStrategy === 'ALL_CHANNELS') {
    channelMode = 'ALL_CHANNELS';
    channels = [...DEMAND_GEN_CHANNELS];
  } else if (controls?.channelStrategy === 'ALL_OWNED_AND_OPERATED_CHANNELS') {
    channelMode = 'ALL_OWNED_AND_OPERATED_CHANNELS';
    channels = DEMAND_GEN_CHANNELS.filter((key) => key !== 'DISPLAY');
  }
  return {
    exists: true,
    adGroupId,
    adGroupName: String(row.adGroup.name),
    adGroupStatus: String(row.adGroup.status),
    campaignId: String(row.campaign.id),
    campaignName: String(row.campaign.name),
    campaignStatus: String(row.campaign.status),
    groupedAudience: row.adGroup.audienceSetting?.useAudienceGrouped === true,
    optimizedTargeting: row.adGroup.optimizedTargetingEnabled === true,
    channelMode,
    channels,
  };
}

export async function readAudienceCriteria(context: GoogleAdsContext, adGroupId: string) {
  const rows = await runGaql(context, `
    SELECT ad_group_criterion.resource_name, ad_group_criterion.audience.audience, ad_group_criterion.status
    FROM ad_group_criterion WHERE ad_group.id = ${adGroupId} AND ad_group_criterion.type = 'AUDIENCE'
      AND ad_group_criterion.status != 'REMOVED'
  `, { cacheTtlMs: 0 });
  return rows.map((row) => ({
    criterion: String(row.adGroupCriterion.resourceName),
    audience: String(row.adGroupCriterion.audience.audience),
    status: String(row.adGroupCriterion.status),
  })).sort((left, right) => left.criterion.localeCompare(right.criterion));
}

async function readSavedAudiences(context: GoogleAdsContext, audienceId?: string) {
  const rows = await runGaql(context, `
    SELECT audience.id, audience.name, audience.resource_name, audience.description
    FROM audience WHERE audience.status = 'ENABLED' AND audience.scope = 'CUSTOMER'
    ${audienceId ? `AND audience.id = ${audienceId}` : 'ORDER BY audience.name LIMIT 51'}
  `, { cacheTtlMs: 0 });
  return rows.map((row) => ({
    audienceId: String(row.audience.id),
    name: String(row.audience.name),
    resourceName: String(row.audience.resourceName),
    ...(typeof row.audience.description === 'string' && { description: row.audience.description }),
  }));
}

export async function getDemandGenTargeting(context: GoogleAdsContext, args: Record<string, unknown>) {
  const id = numericId(args.adGroupId, 'adGroupId');
  const target = await readTarget(context, id);
  if (!target) throw notFound(`Ad group ${id}`);
  const audienceCriteria = target.groupedAudience ? await readAudienceCriteria(context, id) : [];
  const savedAudiences = target.groupedAudience && args.includeSavedAudiences === true ? await readSavedAudiences(context) : undefined;
  return {
    ...target,
    audienceCriteria,
    ...(savedAudiences && { savedAudiences: savedAudiences.slice(0, 50), hasMoreSavedAudiences: savedAudiences.length > 50 }),
    ...(!target.groupedAudience && { audienceRestriction: 'Google Ads requires grouped audiences to be enabled when the ad group is created. A saved audience cannot be attached to this ad group in place.' }),
  };
}

function requestedChannels(value: unknown) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || !value.length || value.some((channel) => !DEMAND_GEN_CHANNELS.some((key) => key === channel))) {
    throw invalidArgument('channels must contain at least one supported Demand Gen channel.');
  }
  return DEMAND_GEN_CHANNELS.filter((channel) => value.includes(channel));
}

function sameChannels(current: unknown, expected: readonly string[]) {
  return Array.isArray(current) && current.length === expected.length && expected.every((channel, index) => current[index] === channel);
}

export const updateDemandGenTargeting: OperationDescriptor = {
  name: 'update_demand_gen_targeting',
  title: 'Change Demand Gen targeting',
  description: 'Set the full list of allowed Demand Gen channels (YouTube in-stream, in-feed, Shorts, Discover, Gmail, Display, Maps) or attach/replace an existing saved audience on one ad group. First use list_ad_groups and get_demand_gen_targeting. Omitted settings stay unchanged. Never use Search network settings for Demand Gen.',
  schema: {
    type: 'object',
    properties: {
      adGroupId: adGroupIdProperty,
      channels: { type: 'array', items: { type: 'string', enum: [...DEMAND_GEN_CHANNELS] }, minItems: 1, maxItems: DEMAND_GEN_CHANNELS.length, description: 'Complete replacement list. Channels not listed are disabled.' },
      audienceId: { type: 'string', description: 'Existing saved audience ID from get_demand_gen_targeting; replaces the current assignment, not the shared audience definition.' },
      reason: reasonProperty,
    },
    required: ['adGroupId'],
    additionalProperties: false,
  },
  internalArgs: ['replacingAudience'],
  actionType: () => 'UPDATE_SETTINGS',
  destructive: (args) => args.replacingAudience === true,
  targetKey: (args) => `ad_group:${args.adGroupId}:demand_gen_targeting`,
  async prepare(args, context) {
    const id = numericId(args.adGroupId, 'adGroupId');
    const channels = requestedChannels(args.channels);
    const audienceId = args.audienceId === undefined ? undefined : numericId(args.audienceId, 'audienceId');
    if (!channels && !audienceId) throw invalidArgument('Provide channels, a saved audience ID, or both.');
    const target = await readTarget(context, id);
    if (!target) throw notFound(`Ad group ${id}`);
    if (audienceId && !target.groupedAudience) {
      throw unsupported('This ad group was not created with grouped audiences. Google Ads does not let you enable them on an existing ad group.', 'Leave this ad group unchanged. A separate ad group created with grouped audiences is required to attach a saved audience.');
    }
    const changes: string[] = [];
    const warnings: string[] = [];
    const normalized: Record<string, unknown> = { adGroupId: id };
    if (args.reason) normalized.reason = args.reason;
    const before: Record<string, unknown> = { ...target };
    if (channels) {
      if (!target.channels?.length) throw unsupported('Google Ads did not return a recognized channel configuration. The current channels could not be verified.');
      if (!sameChannels(target.channels, channels)) {
        normalized.channels = channels;
        changes.push(`Channels: ${target.channels.join(', ')} → ${channels.join(', ')}`);
      }
    }
    if (audienceId) {
      const [criteria, [audience]] = await Promise.all([readAudienceCriteria(context, id), readSavedAudiences(context, audienceId)]);
      if (!audience || audience.resourceName !== `${customerPath(context)}/audiences/${audienceId}`) throw notFound(`Enabled saved audience ${audienceId}`);
      if (criteria.length !== 1 || criteria[0].audience !== audience.resourceName || criteria[0].status !== 'ENABLED') {
        before.audienceCriteria = criteria;
        before.savedAudience = audience;
        normalized.audienceId = audienceId;
        if (criteria.some((item) => item.audience !== audience.resourceName)) normalized.replacingAudience = true;
        changes.push(`Saved audience: ${criteria.map((item) => `${item.audience.split('/').at(-1)} (${item.status})`).join(', ') || 'none assigned'} → ${audience.name} (ID ${audienceId})`);
        if (target.optimizedTargeting) warnings.push('Optimized targeting is enabled; Google may reach people outside this audience.');
      }
    }
    if (!changes.length) throw invalidArgument('The requested Demand Gen targeting is already in place.');
    return {
      args: normalized, before, changes, warnings,
      summary: `Update Demand Gen targeting for "${target.adGroupName}" in "${target.campaignName}". Delivery status will not change.`,
      target: { kind: 'ad_group', campaignId: target.campaignId, campaignName: target.campaignName, adGroupId: id, adGroupName: target.adGroupName, label: `${target.campaignName} › ${target.adGroupName}` },
    };
  },
  async readState(args, context, realIds) {
    const id = numericId(args.adGroupId, 'adGroupId');
    const target = await readTarget(context, id);
    if (!target) return { exists: false };
    if (args.audienceId === undefined) return target;
    const audienceId = numericId(args.audienceId, 'audienceId');
    const audienceCriteria = await readAudienceCriteria(context, id);
    if (realIds) return { ...target, audienceCriteria };
    const [savedAudience] = await readSavedAudiences(context, audienceId);
    return { ...target, audienceCriteria, savedAudience };
  },
  driftKeys: ['campaignId', 'campaignName', 'campaignStatus', 'adGroupName', 'adGroupStatus', 'groupedAudience', 'optimizedTargeting', 'channelMode', 'channels', 'audienceCriteria', 'savedAudience'],
  plan(args, context, state) {
    const operations: Record<string, unknown>[] = [];
    const group = `${customerPath(context)}/adGroups/${numericId(args.adGroupId, 'adGroupId')}`;
    const channels = requestedChannels(args.channels);
    if (channels) {
      const channelControls = demandGenChannelControls(channels);
      const updateMask = channelControls.channelStrategy
        ? `${channelPath}.channelStrategy`
        : channelFlags.map((flag) => `${channelPath}.selectedChannels.${flag}`).join(',');
      operations.push({ adGroupOperation: { updateMask, update: { resourceName: group, demandGenAdGroupSettings: { channelControls } } } });
    }
    if (args.audienceId !== undefined) {
      const audience = `${customerPath(context)}/audiences/${numericId(args.audienceId, 'audienceId')}`;
      const criteria = state.audienceCriteria as Awaited<ReturnType<typeof readAudienceCriteria>> | undefined;
      if (!criteria) throw invalidArgument('Current audience assignments were not available.');
      for (const item of criteria.filter((item) => item.audience !== audience)) {
        operations.push({ adGroupCriterionOperation: { remove: item.criterion } });
      }
      const existing = criteria.find((item) => item.audience === audience);
      if (!existing) {
        operations.push({ adGroupCriterionOperation: { create: { adGroup: group, status: 'ENABLED', audience: { audience } } } });
      } else if (existing.status !== 'ENABLED') {
        operations.push({ adGroupCriterionOperation: { updateMask: 'status', update: { resourceName: existing.criterion, status: 'ENABLED' } } });
      }
    }
    return [{ kind: 'combined', operations }];
  },
  verify(args, after) {
    const issues: string[] = [];
    const channels = requestedChannels(args.channels);
    if (channels && !sameChannels(after.channels, channels)) issues.push('the saved Demand Gen channels differ from the approved list');
    if (args.audienceId !== undefined) {
      const criteria = after.audienceCriteria as Awaited<ReturnType<typeof readAudienceCriteria>> | undefined;
      if (criteria?.length !== 1 || !criteria[0].audience.endsWith(`/audiences/${args.audienceId}`) || criteria[0].status !== 'ENABLED') {
        issues.push('the approved saved audience is not the sole enabled audience assignment');
      }
    }
    return issues;
  },
};
