import { invalidArgument, notFound } from '@/lib/mcp/errors';
import { runGaql, type GoogleAdsContext } from '../gaql';
import { readAudienceCriteria, readTarget } from './demand-gen-targeting';
import {
  customerPath,
  reasonProperty,
  resultResourceNames,
  type JsonSchemaProperty,
  type MutationStep,
  type OperationDescriptor,
  type PlannedStep,
} from './types';

/**
 * Reusable Google Ads audiences: segment lookup, custom segment creation and
 * audience creation, optionally attached to a grouped Demand Gen ad group.
 */

export const SEGMENT_KINDS = ['AFFINITY', 'IN_MARKET', 'LIFE_EVENT', 'DETAILED_DEMOGRAPHIC', 'CUSTOM_SEGMENT', 'USER_LIST', 'AUDIENCE'] as const;
type SegmentKind = (typeof SEGMENT_KINDS)[number];

interface Segment {
  id: string;
  name: string;
  kind: SegmentKind;
  detail?: string;
}

const AGE_RANGES: Record<string, { minAge: number; maxAge?: number }> = {
  '18-24': { minAge: 18, maxAge: 24 },
  '25-34': { minAge: 25, maxAge: 34 },
  '35-44': { minAge: 35, maxAge: 44 },
  '45-54': { minAge: 45, maxAge: 54 },
  '55-64': { minAge: 55, maxAge: 64 },
  '65+': { minAge: 65 },
};

/** Segment ID argument → kind it must resolve to, and the Audience segment it becomes. */
const SEGMENT_ARGS = {
  customSegmentIds: { kinds: ['CUSTOM_SEGMENT'], label: 'Custom segments', segment: (path: string) => ({ customAudience: { customAudience: path } }), path: 'customAudiences' },
  interestIds: { kinds: ['AFFINITY', 'IN_MARKET'], label: 'Interests and in-market', segment: (path: string) => ({ userInterest: { userInterestCategory: path } }), path: 'userInterests' },
  lifeEventIds: { kinds: ['LIFE_EVENT'], label: 'Life events', segment: (path: string) => ({ lifeEvent: { lifeEvent: path } }), path: 'lifeEvents' },
  detailedDemographicIds: { kinds: ['DETAILED_DEMOGRAPHIC'], label: 'Detailed demographics', segment: (path: string) => ({ detailedDemographic: { detailedDemographic: path } }), path: 'detailedDemographics' },
  userListIds: { kinds: ['USER_LIST'], label: 'Your data segments', segment: (path: string) => ({ userList: { userList: path } }), path: 'userLists' },
} as const;
type SegmentArg = keyof typeof SEGMENT_ARGS;
const SEGMENT_ARG_NAMES = Object.keys(SEGMENT_ARGS) as SegmentArg[];

const idListProperty = (description: string): JsonSchemaProperty => ({ type: 'array', items: { type: 'string' }, maxItems: 50, description });
const memberListProperty = (description: string, maxLength: number): JsonSchemaProperty => ({ type: 'array', items: { type: 'string', maxLength }, maxItems: 100, description });

function ids(value: unknown, field: string): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw invalidArgument(`${field} must be a list of numeric Google Ads IDs.`);
  for (const id of value) {
    if (typeof id !== 'string' || !/^[1-9]\d*$/.test(id)) throw invalidArgument(`${field} must contain numeric Google Ads IDs from search_audience_segments.`);
  }
  return [...new Set(value as string[])];
}

function text(value: unknown) {
  return String(value ?? '');
}

async function readSegments(context: GoogleAdsContext, kind: SegmentKind, fresh = false): Promise<Segment[]> {
  const options = fresh ? { cacheTtlMs: 0 } : {};
  switch (kind) {
    case 'AFFINITY':
    case 'IN_MARKET': {
      const rows = await runGaql(context, `
        SELECT user_interest.user_interest_id, user_interest.name, user_interest.taxonomy_type, user_interest.launched_to_all
        FROM user_interest WHERE user_interest.taxonomy_type = '${kind}'
      `, options);
      return rows.map((row) => ({ id: text(row.userInterest?.userInterestId), name: text(row.userInterest?.name), kind }));
    }
    case 'LIFE_EVENT': {
      const rows = await runGaql(context, 'SELECT life_event.id, life_event.name FROM life_event', options);
      return rows.map((row) => ({ id: text(row.lifeEvent?.id), name: text(row.lifeEvent?.name), kind }));
    }
    case 'DETAILED_DEMOGRAPHIC': {
      const rows = await runGaql(context, 'SELECT detailed_demographic.id, detailed_demographic.name FROM detailed_demographic', options);
      return rows.map((row) => ({ id: text(row.detailedDemographic?.id), name: text(row.detailedDemographic?.name), kind }));
    }
    case 'CUSTOM_SEGMENT': {
      const rows = await runGaql(context, `
        SELECT custom_audience.id, custom_audience.name, custom_audience.type, custom_audience.description
        FROM custom_audience WHERE custom_audience.status = 'ENABLED'
      `, options);
      return rows.map((row) => ({ id: text(row.customAudience?.id), name: text(row.customAudience?.name), kind, detail: row.customAudience?.type ? text(row.customAudience.type) : undefined }));
    }
    case 'USER_LIST': {
      const rows = await runGaql(context, `
        SELECT user_list.id, user_list.name, user_list.type
        FROM user_list WHERE user_list.account_user_list_status = 'ACTIVE'
      `, options);
      return rows.map((row) => ({ id: text(row.userList?.id), name: text(row.userList?.name), kind, detail: row.userList?.type ? text(row.userList.type) : undefined }));
    }
    case 'AUDIENCE': {
      const rows = await runGaql(context, `
        SELECT audience.id, audience.name, audience.description FROM audience
        WHERE audience.status = 'ENABLED' AND audience.scope = 'CUSTOMER'
      `, options);
      return rows.map((row) => ({ id: text(row.audience?.id), name: text(row.audience?.name), kind, detail: typeof row.audience?.description === 'string' ? row.audience.description : undefined }));
    }
  }
}

/** Read tool: find segment IDs to build an audience from, or existing audiences to reuse. */
export async function searchAudienceSegments(context: GoogleAdsContext, args: Record<string, unknown>) {
  const requested = Array.isArray(args.types) && args.types.length ? args.types : [...SEGMENT_KINDS];
  const kinds = SEGMENT_KINDS.filter((kind) => requested.includes(kind));
  if (!kinds.length) throw invalidArgument(`types must contain: ${SEGMENT_KINDS.join(', ')}.`);
  const words = text(args.query).toLowerCase().split(/\s+/).filter(Boolean);
  const limit = Math.min(Math.max(Number(args.limit) || 25, 1), 50);
  const lists = await Promise.all(kinds.map((kind) => readSegments(context, kind, ['CUSTOM_SEGMENT', 'USER_LIST', 'AUDIENCE'].includes(kind))));
  const matches = lists.flat().filter((segment) => segment.id && words.every((word) => segment.name.toLowerCase().includes(word)));
  return {
    query: args.query ?? null,
    types: kinds,
    segments: matches.slice(0, limit),
    totalMatches: matches.length,
    ...(matches.length > limit && { note: 'More segments matched; refine the query to see them.' }),
  };
}

function customSegmentArgs(value: unknown) {
  if (value === undefined) return undefined;
  const raw = value as Record<string, unknown>;
  const name = text(raw.name).trim();
  if (!name) throw invalidArgument('customSegment.name is required.');
  const unique = (list: unknown) => [...new Set((Array.isArray(list) ? list : []).map((item) => text(item).trim()).filter(Boolean))];
  const keywords = unique(raw.keywords);
  const urls = unique(raw.urls);
  const apps = unique(raw.apps);
  for (const keyword of keywords) {
    if (keyword.length > 80 || keyword.split(/\s+/).length > 10) throw invalidArgument(`Custom segment keyword "${keyword}" must be at most 10 words and 80 characters.`);
  }
  for (const url of urls) {
    if (!/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(url) || url.length > 2048) throw invalidArgument(`Custom segment URL "${url}" must be a full http(s) URL.`);
  }
  for (const app of apps) {
    if (!/^[A-Za-z][\w]*(\.[A-Za-z][\w]*)+$/.test(app)) throw invalidArgument(`"${app}" is not an Android app package name such as com.example.app.`);
  }
  if (!keywords.length && !urls.length && !apps.length) throw invalidArgument('customSegment needs at least one keyword, URL or app.');
  const type = raw.type === 'SEARCH' ? 'SEARCH' : 'AUTO';
  if (type === 'SEARCH' && (urls.length || apps.length)) throw invalidArgument('A SEARCH custom segment uses Google search terms only; remove URLs and apps or use type AUTO.');
  return {
    name,
    type,
    ...(raw.description ? { description: text(raw.description).trim() } : {}),
    ...(keywords.length ? { keywords } : {}),
    ...(urls.length ? { urls } : {}),
    ...(apps.length ? { apps } : {}),
  };
}

type CustomSegmentArgs = NonNullable<ReturnType<typeof customSegmentArgs>>;

function customSegmentMembers(segment: CustomSegmentArgs) {
  return [
    ...(segment.keywords || []).map((keyword) => ({ memberType: 'KEYWORD', keyword })),
    ...(segment.urls || []).map((url) => ({ memberType: 'URL', url })),
    ...(segment.apps || []).map((app) => ({ memberType: 'APP', app })),
  ];
}

function audienceDefinition(args: Record<string, unknown>, context: GoogleAdsContext, newSegment?: string) {
  const customer = customerPath(context);
  const segments: Record<string, unknown>[] = newSegment ? [{ customAudience: { customAudience: newSegment } }] : [];
  for (const key of SEGMENT_ARG_NAMES) {
    const spec = SEGMENT_ARGS[key];
    segments.push(...ids(args[key], key).map((id) => spec.segment(`${customer}/${spec.path}/${id}`)));
  }
  const dimensions: Record<string, unknown>[] = segments.length ? [{ audienceSegments: { segments } }] : [];
  const ages = (args.ageRanges || []) as string[];
  if (ages.length) dimensions.push({ age: { ageRanges: ages.map((range) => AGE_RANGES[range]), includeUndetermined: args.includeUnknownAge !== false } });
  const genders = (args.genders || []) as string[];
  if (genders.length) dimensions.push({ gender: { genders, includeUndetermined: args.includeUnknownGender !== false } });
  const excluded = ids(args.excludedUserListIds, 'excludedUserListIds');
  return {
    name: args.name,
    ...(args.description ? { description: args.description } : {}),
    dimensions,
    ...(excluded.length ? { exclusionDimension: { exclusions: excluded.map((id) => ({ userList: { userList: `${customer}/userLists/${id}` } })) } } : {}),
  };
}

async function existingNames(context: GoogleAdsContext, withSegments: boolean) {
  const [audiences, segments] = await Promise.all([
    runGaql(context, "SELECT audience.id, audience.name FROM audience WHERE audience.status = 'ENABLED'", { cacheTtlMs: 0 }),
    withSegments ? readSegments(context, 'CUSTOM_SEGMENT', true) : Promise.resolve([]),
  ]);
  return {
    audiences: new Set(audiences.map((row) => text(row.audience?.name).toLowerCase())),
    segments: new Set(segments.map((segment) => segment.name.toLowerCase())),
  };
}

async function readCreated(context: GoogleAdsContext, from: 'audience' | 'custom_audience', id: string) {
  const [row] = await runGaql(context, `SELECT ${from}.id, ${from}.name, ${from}.status FROM ${from} WHERE ${from}.id = ${id}`, { cacheTtlMs: 0 });
  const item = from === 'audience' ? row?.audience : row?.customAudience;
  return item ? { id: text(item.id), name: text(item.name), status: text(item.status) } : undefined;
}

export const createAudience: OperationDescriptor = {
  name: 'create_audience',
  title: 'Create audience',
  description: 'Create a reusable Google Ads audience (shared library) from custom segments (keywords, URLs, apps), affinity / in-market interests, life events, detailed demographics, your data segments, age and gender, with optional data-segment exclusions. Can create a new custom segment in the same change and optionally attach the audience to a Demand Gen ad group that uses grouped audiences, replacing its current audience. Use search_audience_segments first for IDs; never invent IDs.',
  schema: {
    type: 'object',
    properties: {
      name: { type: 'string', maxLength: 255, description: 'Audience name, unique in the account.' },
      description: { type: 'string', maxLength: 500 },
      customSegment: {
        type: 'object',
        description: 'New custom segment to create and include. AUTO reaches people interested in or researching these terms, sites and apps; SEARCH uses Google search terms only.',
        properties: {
          name: { type: 'string', maxLength: 255 },
          type: { type: 'string', enum: ['AUTO', 'SEARCH'] },
          description: { type: 'string', maxLength: 500 },
          keywords: memberListProperty('Interests, products or search terms (max 10 words each).', 80),
          urls: memberListProperty('Full URLs of sites similar to what the audience browses.', 2048),
          apps: memberListProperty('Android package names, e.g. com.example.app.', 255),
        },
        required: ['name'],
        additionalProperties: false,
      },
      customSegmentIds: idListProperty('Existing custom segment IDs.'),
      interestIds: idListProperty('Affinity or in-market user interest IDs.'),
      lifeEventIds: idListProperty('Life event IDs.'),
      detailedDemographicIds: idListProperty('Detailed demographic IDs.'),
      userListIds: idListProperty('Your data segment (remarketing / customer list) IDs.'),
      excludedUserListIds: idListProperty('Your data segment IDs to exclude.'),
      ageRanges: { type: 'array', items: { type: 'string', enum: Object.keys(AGE_RANGES) }, maxItems: 6 },
      includeUnknownAge: { type: 'boolean', description: 'Default true, as in Google Ads.' },
      genders: { type: 'array', items: { type: 'string', enum: ['MALE', 'FEMALE'] }, maxItems: 2 },
      includeUnknownGender: { type: 'boolean', description: 'Default true, as in Google Ads.' },
      attachToAdGroupId: { type: 'string', description: 'Optional Demand Gen ad group ID (from list_ad_groups) to use this audience.' },
      reason: reasonProperty,
    },
    required: ['name'],
    additionalProperties: false,
  },
  internalArgs: ['replacingAudience'],
  actionType: () => 'UPDATE_SETTINGS',
  destructive: (args) => args.replacingAudience === true,
  targetKey: (args) => `audience:new:${text(args.name).toLowerCase()}`,
  async prepare(args, context) {
    const name = text(args.name).trim();
    if (!name) throw invalidArgument('name is required.');
    const customSegment = customSegmentArgs(args.customSegment);
    const ageRanges = Object.keys(AGE_RANGES).filter((range) => ((args.ageRanges || []) as string[]).includes(range));
    const genders = ['MALE', 'FEMALE'].filter((gender) => ((args.genders || []) as string[]).includes(gender));
    const requestedIds = Object.fromEntries(SEGMENT_ARG_NAMES.map((key) => [key, ids(args[key], key)])) as Record<SegmentArg, string[]>;
    const excluded = ids(args.excludedUserListIds, 'excludedUserListIds');
    const segmentCount = SEGMENT_ARG_NAMES.reduce((total, key) => total + requestedIds[key].length, customSegment ? 1 : 0);
    if (!segmentCount && !ageRanges.length && !genders.length) {
      throw invalidArgument('An audience needs at least one segment, age range or gender. Use search_audience_segments to find segment IDs, or provide a customSegment.');
    }
    if (ageRanges.length === Object.keys(AGE_RANGES).length && args.includeUnknownAge !== false) ageRanges.length = 0;
    if (genders.length === 2 && args.includeUnknownGender !== false) genders.length = 0;

    const neededKinds = new Set<SegmentKind>();
    for (const key of SEGMENT_ARG_NAMES) if (requestedIds[key].length) SEGMENT_ARGS[key].kinds.forEach((kind) => neededKinds.add(kind));
    if (excluded.length) neededKinds.add('USER_LIST');
    const catalog = new Map<SegmentKind, Segment[]>();
    await Promise.all([...neededKinds].map(async (kind) => catalog.set(kind, await readSegments(context, kind, true))));
    const resolve = (id: string, kinds: readonly SegmentKind[], field: string) => {
      for (const kind of kinds) {
        const match = catalog.get(kind)?.find((segment) => segment.id === id);
        if (match) return match;
      }
      throw notFound(`${field} ${id} (look it up with search_audience_segments)`);
    };

    const changes = [`New audience: ${name}${args.description ? ` — ${text(args.description)}` : ''}`];
    if (customSegment) {
      const members = [
        customSegment.keywords && `keywords: ${customSegment.keywords.join(', ')}`,
        customSegment.urls && `URLs: ${customSegment.urls.join(', ')}`,
        customSegment.apps && `apps: ${customSegment.apps.join(', ')}`,
      ].filter(Boolean);
      changes.push(`New custom segment "${customSegment.name}" (${customSegment.type === 'SEARCH' ? 'Google search terms' : 'interests and browsing'}) — ${members.join('; ')}`);
    }
    for (const key of SEGMENT_ARG_NAMES) {
      const resolved = requestedIds[key].map((id) => resolve(id, SEGMENT_ARGS[key].kinds, key));
      if (resolved.length) changes.push(`${SEGMENT_ARGS[key].label}: ${resolved.map((segment) => `${segment.name} (ID ${segment.id})`).join(', ')}`);
    }
    if (excluded.length) changes.push(`Exclude: ${excluded.map((id) => `${resolve(id, ['USER_LIST'], 'excludedUserListIds').name} (ID ${id})`).join(', ')}`);
    if (ageRanges.length) changes.push(`Ages: ${ageRanges.join(', ')}${args.includeUnknownAge === false ? '' : ', unknown'}`);
    if (genders.length) changes.push(`Genders: ${genders.map((gender) => gender.toLowerCase()).join(', ')}${args.includeUnknownGender === false ? '' : ', unknown'}`);
    const warnings: string[] = [];
    if (segmentCount > 1) warnings.push('People in any one of the listed segments are included; age and gender narrow that group.');

    const names = await existingNames(context, Boolean(customSegment));
    if (names.audiences.has(name.toLowerCase())) throw invalidArgument(`An audience named "${name}" already exists. Use a different name or reuse it with update_demand_gen_targeting.`);
    if (customSegment && names.segments.has(customSegment.name.toLowerCase())) {
      throw invalidArgument(`A custom segment named "${customSegment.name}" already exists. Reuse its ID in customSegmentIds or choose a new name.`);
    }

    const normalized: Record<string, unknown> = {
      name,
      ...(args.description ? { description: text(args.description).trim() } : {}),
      ...(customSegment ? { customSegment } : {}),
      ...Object.fromEntries(SEGMENT_ARG_NAMES.filter((key) => requestedIds[key].length).map((key) => [key, requestedIds[key]])),
      ...(excluded.length ? { excludedUserListIds: excluded } : {}),
      ...(ageRanges.length ? { ageRanges, ...(args.includeUnknownAge === false ? { includeUnknownAge: false } : {}) } : {}),
      ...(genders.length ? { genders, ...(args.includeUnknownGender === false ? { includeUnknownGender: false } : {}) } : {}),
      ...(args.reason ? { reason: args.reason } : {}),
    };
    if (!normalized.customSegment && !SEGMENT_ARG_NAMES.some((key) => normalized[key]) && !normalized.ageRanges && !normalized.genders) {
      throw invalidArgument('Selecting every age and gender (including unknown) does not narrow anyone. Add a segment or a narrower demographic.');
    }
    const before: Record<string, unknown> = { audienceNameTaken: false, ...(customSegment ? { customSegmentNameTaken: false } : {}) };
    let target: Awaited<ReturnType<OperationDescriptor['prepare']>>['target'] = { kind: 'account', label: context.accountName || 'Google Ads account' };
    let summary = `Create the reusable audience "${name}".`;

    if (args.attachToAdGroupId !== undefined) {
      const [adGroupId] = ids([args.attachToAdGroupId], 'attachToAdGroupId');
      const group = await readTarget(context, adGroupId);
      if (!group) throw notFound(`Ad group ${adGroupId}`);
      if (!group.groupedAudience) {
        throw invalidArgument(`Ad group "${group.adGroupName}" was not created with grouped audiences, and Google Ads cannot enable them later. Create the audience without attachToAdGroupId, then use it in a new Demand Gen ad group.`);
      }
      const criteria = await readAudienceCriteria(context, adGroupId);
      normalized.attachToAdGroupId = adGroupId;
      if (criteria.length) normalized.replacingAudience = true;
      Object.assign(before, group, { audienceCriteria: criteria });
      changes.push(`Use it in Demand Gen ad group "${group.adGroupName}"${criteria.length ? `, replacing ${criteria.length} current audience assignment(s)` : ''}`);
      if (group.optimizedTargeting) warnings.push('Optimized targeting is enabled on this ad group; Google may reach people outside this audience.');
      summary = `Create the audience "${name}" and use it in "${group.adGroupName}" (${group.campaignName}). Delivery status will not change.`;
      target = { kind: 'ad_group', campaignId: group.campaignId, campaignName: group.campaignName, adGroupId, adGroupName: group.adGroupName, label: `${group.campaignName} › ${group.adGroupName}` };
    } else {
      warnings.push('The audience is saved to the shared library and does not change any campaign until it is used.');
    }
    if (customSegment) warnings.push('The custom segment is created first; if Google then rejects the audience, the unused custom segment remains in the library.');
    return { args: normalized, before, changes, warnings, summary, target };
  },
  async readState(args, context, realIds) {
    const adGroupId = args.attachToAdGroupId === undefined ? undefined : text(args.attachToAdGroupId);
    if (realIds?.audienceId) {
      const [audience, customSegment, audienceCriteria] = await Promise.all([
        readCreated(context, 'audience', realIds.audienceId),
        realIds.customSegmentId ? readCreated(context, 'custom_audience', realIds.customSegmentId) : undefined,
        adGroupId ? readAudienceCriteria(context, adGroupId) : undefined,
      ]);
      return { audience, customSegment, audienceCriteria };
    }
    const names = await existingNames(context, Boolean(args.customSegment));
    const state: Record<string, unknown> = {
      audienceNameTaken: names.audiences.has(text(args.name).toLowerCase()),
      ...(args.customSegment ? { customSegmentNameTaken: names.segments.has(text((args.customSegment as CustomSegmentArgs).name).toLowerCase()) } : {}),
    };
    if (!adGroupId) return state;
    const group = await readTarget(context, adGroupId);
    if (!group) return { exists: false };
    return { ...state, ...group, audienceCriteria: await readAudienceCriteria(context, adGroupId) };
  },
  driftKeys: ['audienceNameTaken', 'customSegmentNameTaken', 'campaignId', 'campaignStatus', 'adGroupName', 'adGroupStatus', 'groupedAudience', 'optimizedTargeting', 'audienceCriteria'],
  plan(args, context, state) {
    const customer = customerPath(context);
    const audience = `${customer}/audiences/-1`;
    const criteria = (state.audienceCriteria || []) as Awaited<ReturnType<typeof readAudienceCriteria>>;
    const audienceStep = (segment?: string): MutationStep => ({
      kind: 'combined',
      operations: [
        { audienceOperation: { create: { resourceName: audience, ...audienceDefinition(args, context, segment) } } },
        ...(args.attachToAdGroupId === undefined ? [] : [
          ...criteria.map((item) => ({ adGroupCriterionOperation: { remove: item.criterion } })),
          { adGroupCriterionOperation: { create: { adGroup: `${customer}/adGroups/${text(args.attachToAdGroupId)}`, status: 'ENABLED', audience: { audience } } } },
        ]),
      ],
    });
    const segment = args.customSegment as CustomSegmentArgs | undefined;
    if (!segment) return [audienceStep()];
    const steps: PlannedStep[] = [
      {
        kind: 'service',
        service: 'customAudiences',
        operations: [{ create: { name: segment.name, type: segment.type, ...(segment.description ? { description: segment.description } : {}), members: customSegmentMembers(segment) } }],
      },
      (prior) => {
        const created = resultResourceNames(prior[0]).find((name) => name.includes('/customAudiences/'));
        return created ? audienceStep(created) : null;
      },
    ];
    return steps;
  },
  realIds(_args, results) {
    const names = results.flatMap((result) => resultResourceNames(result));
    const audience = names.find((name) => name.includes('/audiences/'));
    const segment = names.find((name) => name.includes('/customAudiences/'));
    return {
      ...(audience ? { audienceId: audience.split('/').pop()! } : {}),
      ...(segment ? { customSegmentId: segment.split('/').pop()! } : {}),
    };
  },
  verify(args, after, realIds) {
    const issues: string[] = [];
    const audience = after.audience as { name: string; status: string } | undefined;
    if (!audience) return ['audience not found after creation'];
    if (audience.name !== args.name) issues.push(`audience name is ${audience.name}`);
    if (audience.status && audience.status !== 'ENABLED') issues.push(`audience status is ${audience.status}`);
    if (args.customSegment && !after.customSegment) issues.push('custom segment not found after creation');
    if (args.attachToAdGroupId !== undefined) {
      const criteria = (after.audienceCriteria || []) as Awaited<ReturnType<typeof readAudienceCriteria>>;
      if (criteria.length !== 1 || !criteria[0].audience.endsWith(`/audiences/${realIds.audienceId}`) || criteria[0].status !== 'ENABLED') {
        issues.push('the new audience is not the sole enabled audience on the ad group');
      }
    }
    return issues;
  },
};
