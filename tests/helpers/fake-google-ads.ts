/**
 * Deterministic in-memory Google Ads backend for integration tests.
 *
 * It answers GAQL `searchStream` queries and applies `:mutate` requests to an
 * in-memory account, so proposal preparation, execution, drift detection and
 * read-back verification run against behaviour that changes when the account
 * changes. Every request is recorded so tests can assert API usage.
 */

export interface FakeMetrics {
  impressions: number;
  clicks: number;
  costMicros: number;
  conversions: number;
  conversionsValue: number;
}

export interface FakeCampaign {
  id: string;
  name: string;
  status: 'ENABLED' | 'PAUSED' | 'REMOVED';
  channel: 'SEARCH' | 'MULTI_CHANNEL' | 'DISPLAY' | 'PERFORMANCE_MAX' | 'VIDEO' | 'DEMAND_GEN';
  subType?: string;
  bidding: string;
  budgetId: string;
  budgetMicros: number;
  sharedBudget?: boolean;
  metrics: FakeMetrics;
  lostToBudget?: number;
  network?: { targetGoogleSearch: boolean; targetSearchNetwork: boolean; targetContentNetwork: boolean; targetPartnerSearchNetwork: boolean };
  geoTargetTypeSetting?: { positiveGeoTargetType?: string; negativeGeoTargetType?: string };
  startDateTime?: string;
  endDateTime?: string;
  targetCpaMicros?: number;
  targetRoas?: number;
  cpcCeilingMicros?: number;
  app?: { appId: string; appStore: string; biddingStrategyGoalType: string };
  selective?: string[];
  demandGenCampaignSettings?: { upgradedTargeting?: boolean };
}

export interface FakeAdGroup {
  id: string;
  campaignId: string;
  name: string;
  status: 'ENABLED' | 'PAUSED' | 'REMOVED';
  cpcBidMicros?: number;
  groupedAudience?: boolean;
  optimizedTargeting?: boolean;
  metrics: FakeMetrics;
}

export interface FakeKeyword {
  adGroupId: string;
  criterionId: string;
  text: string;
  matchType: 'EXACT' | 'PHRASE' | 'BROAD';
  status: 'ENABLED' | 'PAUSED' | 'REMOVED';
  negative?: boolean;
  cpcBidMicros?: number;
  qualityScore?: number;
  metrics: FakeMetrics;
}

export interface FakeGeoTarget {
  id: string;
  name: string;
  canonicalName: string;
  countryCode: string;
  targetType: string;
  status: 'ENABLED' | 'REMOVAL_PLANNED';
}

export interface FakeCampaignLocation {
  campaignId: string;
  criterionId: string;
  geoTargetConstant: string;
  negative: boolean;
}

export interface FakeAccount {
  customerId: string;
  name: string;
  currency: string;
  timeZone: string;
  campaigns: FakeCampaign[];
  adGroups: FakeAdGroup[];
  keywords: FakeKeyword[];
  campaignNegatives: Array<{ campaignId: string; criterionId: string; text: string; matchType: string }>;
  campaignLocations: FakeCampaignLocation[];
  geoTargets: FakeGeoTarget[];
  searchTerms: Array<{ campaignId: string; adGroupId: string; term: string; status: string; metrics: FakeMetrics }>;
  conversionActions: Array<{ id: string; name: string; category: string; origin: string; type: string; status: string; primaryForGoal: boolean }>;
  campaignGoals: Array<{ campaignId: string; category: string; origin: string; biddable: boolean }>;
  goalConfigs: Record<string, { level: 'CUSTOMER' | 'CAMPAIGN'; customGoal?: string }>;
  customGoals: Array<{ id: string; name: string; actions: string[]; status: string }>;
  assets?: Array<{ id: string; name: string; type: string; width?: number; height?: number; youtubeVideoId?: string; data?: string }>;
  campaignLanguages?: Array<{ campaignId: string; languageConstant: string }>;
  adGroupSettings?: Record<string, unknown>;
  audiences?: Array<{ id: string; name: string; description?: string; dimensions?: unknown[]; exclusionDimension?: unknown }>;
  customAudiences?: Array<{ id: string; name: string; type: string; members: unknown[] }>;
  userInterests?: Array<{ id: string; name: string; taxonomy: string }>;
  userLists?: Array<{ id: string; name: string; type: string }>;
  audienceCriteria?: Array<{ adGroupId: string; criterionId: string; audience: string; status: string }>;
  ads?: Array<{ adGroupId: string; ad: Record<string, any> }>;
}

export interface RecordedRequest {
  kind: 'query' | 'mutate';
  url: string;
  query?: string;
  from?: string;
  service?: string;
  body?: any;
  validateOnly?: boolean;
}

export function metrics(cost: number, conversions: number, clicks = Math.round(cost), value = conversions * 40, impressions = clicks * 20): FakeMetrics {
  return { impressions, clicks, costMicros: Math.round(cost * 1_000_000), conversions, conversionsValue: value };
}

export function defaultAccount(): FakeAccount {
  const cid = '1234567890';
  return {
    customerId: cid,
    name: 'Acme Outdoors',
    currency: 'USD',
    timeZone: 'America/New_York',
    campaigns: [
      { id: '111', name: 'Brand - Search', status: 'ENABLED', channel: 'SEARCH', bidding: 'MANUAL_CPC', budgetId: '9111', budgetMicros: 50_000_000, metrics: metrics(900, 60), lostToBudget: 0.32, network: { targetGoogleSearch: true, targetSearchNetwork: true, targetContentNetwork: false, targetPartnerSearchNetwork: false } },
      { id: '222', name: 'Generic - Hiking Boots', status: 'ENABLED', channel: 'SEARCH', bidding: 'MAXIMIZE_CONVERSIONS', budgetId: '9222', budgetMicros: 80_000_000, metrics: metrics(1500, 10), network: { targetGoogleSearch: true, targetSearchNetwork: false, targetContentNetwork: false, targetPartnerSearchNetwork: false } },
      { id: '333', name: 'Generic - Hiking Boots (Old)', status: 'PAUSED', channel: 'SEARCH', bidding: 'MANUAL_CPC', budgetId: '9333', budgetMicros: 20_000_000, metrics: metrics(0, 0, 0) },
      { id: '444', name: 'Trail App Installs', status: 'ENABLED', channel: 'MULTI_CHANNEL', subType: 'APP_CAMPAIGN', bidding: 'TARGET_CPA', budgetId: '9444', budgetMicros: 30_000_000, metrics: metrics(600, 120), targetCpaMicros: 5_000_000, app: { appId: 'com.acme.trail', appStore: 'GOOGLE_APP_STORE', biddingStrategyGoalType: 'OPTIMIZE_INSTALLS_TARGET_INSTALL_COST' } },
    ],
    adGroups: [
      { id: '5001', campaignId: '111', name: 'Brand Exact', status: 'ENABLED', cpcBidMicros: 1_200_000, metrics: metrics(900, 60) },
      { id: '5002', campaignId: '222', name: 'Boots', status: 'ENABLED', cpcBidMicros: 2_000_000, metrics: metrics(1500, 10) },
    ],
    keywords: [
      { adGroupId: '5001', criterionId: '7001', text: 'acme outdoors', matchType: 'EXACT', status: 'ENABLED', qualityScore: 9, metrics: metrics(900, 60) },
      { adGroupId: '5002', criterionId: '7002', text: 'hiking boots', matchType: 'BROAD', status: 'ENABLED', qualityScore: 3, metrics: metrics(1200, 4) },
      { adGroupId: '5002', criterionId: '7003', text: 'waterproof boots', matchType: 'PHRASE', status: 'ENABLED', qualityScore: 7, metrics: metrics(300, 6) },
    ],
    campaignNegatives: [{ campaignId: '222', criterionId: '8001', text: 'free', matchType: 'BROAD' }],
    campaignLocations: [
      { campaignId: '111', criterionId: '8101', geoTargetConstant: 'geoTargetConstants/2840', negative: false },
      { campaignId: '111', criterionId: '8102', geoTargetConstant: 'geoTargetConstants/2124', negative: false },
      { campaignId: '222', criterionId: '8201', geoTargetConstant: 'geoTargetConstants/2840', negative: false },
      { campaignId: '444', criterionId: '8401', geoTargetConstant: 'geoTargetConstants/2826', negative: false },
    ],
    geoTargets: [
      { id: '2840', name: 'United States', canonicalName: 'United States', countryCode: 'US', targetType: 'Country', status: 'ENABLED' },
      { id: '2826', name: 'United Kingdom', canonicalName: 'United Kingdom', countryCode: 'GB', targetType: 'Country', status: 'ENABLED' },
      { id: '2124', name: 'Canada', canonicalName: 'Canada', countryCode: 'CA', targetType: 'Country', status: 'ENABLED' },
      { id: '2036', name: 'Australia', canonicalName: 'Australia', countryCode: 'AU', targetType: 'Country', status: 'ENABLED' },
      { id: '2276', name: 'Germany', canonicalName: 'Germany', countryCode: 'DE', targetType: 'Country', status: 'ENABLED' },
      { id: '2250', name: 'France', canonicalName: 'France', countryCode: 'FR', targetType: 'Country', status: 'ENABLED' },
      { id: '2784', name: 'United Arab Emirates', canonicalName: 'United Arab Emirates', countryCode: 'AE', targetType: 'Country', status: 'ENABLED' },
      { id: '2682', name: 'Saudi Arabia', canonicalName: 'Saudi Arabia', countryCode: 'SA', targetType: 'Country', status: 'ENABLED' },
      { id: '2818', name: 'Egypt', canonicalName: 'Egypt', countryCode: 'EG', targetType: 'Country', status: 'ENABLED' },
      { id: '21137', name: 'California', canonicalName: 'California,United States', countryCode: 'US', targetType: 'State', status: 'ENABLED' },
      { id: '21176', name: 'Texas', canonicalName: 'Texas,United States', countryCode: 'US', targetType: 'State', status: 'ENABLED' },
      { id: '21132', name: 'Alaska', canonicalName: 'Alaska,United States', countryCode: 'US', targetType: 'State', status: 'ENABLED' },
      { id: '21142', name: 'Florida', canonicalName: 'Florida,United States', countryCode: 'US', targetType: 'State', status: 'ENABLED' },
      { id: '1006886', name: 'London', canonicalName: 'London,England,United Kingdom', countryCode: 'GB', targetType: 'City', status: 'ENABLED' },
      { id: '1002376', name: 'London', canonicalName: 'London,Ontario,Canada', countryCode: 'CA', targetType: 'City', status: 'ENABLED' },
      { id: '1006094', name: 'Paris', canonicalName: 'Paris,Ile-de-France,France', countryCode: 'FR', targetType: 'City', status: 'ENABLED' },
      { id: '1026741', name: 'Paris', canonicalName: 'Paris,Texas,United States', countryCode: 'US', targetType: 'City', status: 'ENABLED' },
      { id: '1023191', name: 'New York', canonicalName: 'New York,New York,United States', countryCode: 'US', targetType: 'City', status: 'ENABLED' },
      { id: '21167', name: 'New York', canonicalName: 'New York,United States', countryCode: 'US', targetType: 'State', status: 'ENABLED' },
    ],
    searchTerms: [
      { campaignId: '222', adGroupId: '5002', term: 'hiking boots repair', status: 'NONE', metrics: metrics(240, 0) },
      { campaignId: '222', adGroupId: '5002', term: 'cheap hiking boots used', status: 'NONE', metrics: metrics(180, 0) },
      { campaignId: '222', adGroupId: '5002', term: 'best hiking boots women', status: 'NONE', metrics: metrics(400, 7) },
      { campaignId: '111', adGroupId: '5001', term: 'acme outdoors', status: 'ADDED', metrics: metrics(900, 60) },
    ],
    conversionActions: [
      { id: '61', name: 'Website purchase', category: 'PURCHASE', origin: 'WEBSITE', type: 'WEBPAGE', status: 'ENABLED', primaryForGoal: true },
      { id: '62', name: 'Newsletter signup', category: 'SIGNUP', origin: 'WEBSITE', type: 'WEBPAGE', status: 'ENABLED', primaryForGoal: true },
      { id: '63', name: 'Android installs (Google Play)', category: 'DOWNLOAD', origin: 'APP', type: 'GOOGLE_PLAY_DOWNLOAD', status: 'ENABLED', primaryForGoal: true },
      { id: '64', name: 'In-app purchase (Firebase)', category: 'PURCHASE', origin: 'APP', type: 'FIREBASE_ANDROID_CUSTOM', status: 'ENABLED', primaryForGoal: false },
    ],
    campaignGoals: [
      { campaignId: '111', category: 'PURCHASE', origin: 'WEBSITE', biddable: true },
      { campaignId: '111', category: 'SIGNUP', origin: 'WEBSITE', biddable: true },
      { campaignId: '222', category: 'PURCHASE', origin: 'WEBSITE', biddable: true },
      { campaignId: '222', category: 'SIGNUP', origin: 'WEBSITE', biddable: true },
    ],
    goalConfigs: {},
    customGoals: [],
    assets: [],
    campaignLanguages: [],
    adGroupSettings: {},
    ads: [],
  };
}

const LANGUAGES = [
  { id: '1000', code: 'en', name: 'English' },
  { id: '1001', code: 'de', name: 'German' },
  { id: '1002', code: 'fr', name: 'French' },
  { id: '1003', code: 'es', name: 'Spanish' },
];

const enc = (micros?: number) => (micros === undefined ? undefined : String(micros));

function metricRow(value: FakeMetrics) {
  return {
    impressions: String(value.impressions),
    clicks: String(value.clicks),
    costMicros: String(value.costMicros),
    conversions: value.conversions,
    conversionsValue: value.conversionsValue,
  };
}

function idFilter(query: string, field: string): string | undefined {
  const match = new RegExp(`${field.replace(/\./g, '\\.')}\\s*=\\s*(\\d+)`).exec(query);
  return match?.[1];
}

export function googleAdsErrorBody(code: string, family: string, message: string, fieldPath?: string) {
  return {
    error: {
      code: 400,
      message: 'Request contains an invalid argument.',
      status: 'INVALID_ARGUMENT',
      details: [
        {
          '@type': 'type.googleapis.com/google.ads.googleads.v26.errors.GoogleAdsFailure',
          errors: [
            {
              errorCode: { [family]: code },
              message,
              ...(fieldPath ? { location: { fieldPathElements: fieldPath.split('.').map((fieldName) => ({ fieldName })) } } : {}),
            },
          ],
          requestId: 'test-request',
        },
      ],
    },
  };
}

export interface InjectedFailure {
  match: (request: RecordedRequest) => boolean;
  status?: number;
  body: unknown;
  /** Remaining times to fail. */
  times: number;
}

export class FakeGoogleAds {
  account: FakeAccount;
  requests: RecordedRequest[] = [];
  failures: InjectedFailure[] = [];
  /** When set, mutates are accepted but not applied (to test unverified outcomes). */
  dropWrites = false;
  /** Responses for non-Google Ads URLs (YouTube oEmbed, logo images), matched by URL prefix. */
  external: Record<string, () => Response> = {};
  private nextId = 900000;
  private pendingBudget?: { id: string; amount: number };

  constructor(account: FakeAccount = defaultAccount()) {
    this.account = account;
  }

  queries(from?: string) {
    return this.requests.filter((request) => request.kind === 'query' && (!from || request.from === from));
  }

  mutates(includeValidateOnly = false) {
    return this.requests.filter((request) => request.kind === 'mutate' && (includeValidateOnly || !request.validateOnly));
  }

  failNext(match: InjectedFailure['match'], code: string, family = 'fieldError', message = 'Rejected by test.', fieldPath?: string, times = 1) {
    this.failures.push({ match, body: googleAdsErrorBody(code, family, message, fieldPath), times });
  }

  fetch = async (input: unknown, init?: RequestInit): Promise<Response> => {
    const url = String(input);
    if (!url.includes('googleads.googleapis.com')) {
      const handler = Object.entries(this.external).find(([prefix]) => url.startsWith(prefix))?.[1];
      if (handler) {
        this.requests.push({ kind: 'query', url, from: 'external' });
        return handler();
      }
      return new Response(JSON.stringify({ error: 'unexpected external call in test' }), { status: 599 });
    }
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    const isQuery = url.endsWith(':searchStream');
    const isSuggest = url.endsWith('geoTargetConstants:suggest');
    const request: RecordedRequest = isQuery
      ? { kind: 'query', url, query: body.query, from: /FROM\s+(\w+)/i.exec(body.query || '')?.[1] }
      : isSuggest
      ? { kind: 'query', url, from: 'geo_target_constant_suggest', body }
      : { kind: 'mutate', url, service: /\/([A-Za-z]+):mutate$/.exec(url)?.[1], body, validateOnly: Boolean(body.validateOnly) };
    this.requests.push(request);

    const failure = this.failures.find((item) => item.times > 0 && item.match(request));
    if (failure) {
      failure.times -= 1;
      return new Response(JSON.stringify(failure.body), { status: failure.status || 400 });
    }

    try {
      if (isSuggest) return this.json(this.suggestGeoTargets(body));
      if (isQuery) return this.json([{ results: this.query(body.query) }]);
      if (request.validateOnly) return this.json({ results: [] });
      return this.json(this.mutate(request.service || '', body));
    } catch (error) {
      return new Response(
        JSON.stringify(googleAdsErrorBody('INVALID_ARGUMENT', 'requestError', error instanceof Error ? error.message : 'error')),
        { status: 400 }
      );
    }
  };

  private suggestGeoTargets(body: any) {
    const names = Array.isArray(body?.locationNames?.names) ? (body.locationNames.names as string[]) : [];
    const countryFilter = typeof body?.countryCode === 'string' ? body.countryCode.toUpperCase() : undefined;
    const suggestions: Array<Record<string, unknown>> = [];

    for (const searchTerm of names) {
      const norm = searchTerm.toLowerCase().replace(/\s*,\s*/g, ', ').trim();
      const parts = norm.split(',').map((part) => part.trim()).filter(Boolean);
      const matches = this.account.geoTargets.filter((geo) => {
        if (countryFilter && geo.countryCode.toUpperCase() !== countryFilter) return false;
        const nameLower = geo.name.toLowerCase();
        const canonLower = geo.canonicalName.toLowerCase().replace(/\s*,\s*/g, ', ');
        if (canonLower === norm || nameLower === norm) return true;
        if (geo.targetType === 'Country' && geo.countryCode.toLowerCase() === norm) return true;
        if (parts.length > 1 && parts.every((part) => canonLower.includes(part))) return true;
        return nameLower.includes(norm) || canonLower.includes(norm);
      });
      for (const geo of matches) {
        suggestions.push({
          locale: body?.locale || 'en',
          searchTerm,
          geoTargetConstant: {
            id: geo.id,
            resourceName: `geoTargetConstants/${geo.id}`,
            name: geo.name,
            canonicalName: geo.canonicalName,
            countryCode: geo.countryCode,
            targetType: geo.targetType,
            status: geo.status,
          },
        });
      }
    }

    return { geoTargetConstantSuggestions: suggestions };
  }

  private json(value: unknown) {
    return new Response(JSON.stringify(value), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }

  private campaignRow(campaign: FakeCampaign) {
    const cid = this.account.customerId;
    return {
      customer: { id: cid, descriptiveName: this.account.name, currencyCode: this.account.currency, timeZone: this.account.timeZone },
      campaign: {
        id: campaign.id,
        resourceName: `customers/${cid}/campaigns/${campaign.id}`,
        name: campaign.name,
        status: campaign.status,
        primaryStatus: campaign.status === 'ENABLED' ? 'ELIGIBLE' : 'PAUSED',
        advertisingChannelType: campaign.channel,
        advertisingChannelSubType: campaign.subType,
        biddingStrategyType: campaign.bidding,
        campaignBudget: `customers/${cid}/campaignBudgets/${campaign.budgetId}`,
        startDateTime: campaign.startDateTime,
        endDateTime: campaign.endDateTime,
        networkSettings: campaign.network,
        ...(campaign.geoTargetTypeSetting ? { geoTargetTypeSetting: campaign.geoTargetTypeSetting } : {}),
        ...(campaign.bidding === 'MAXIMIZE_CONVERSIONS' && campaign.targetCpaMicros ? { maximizeConversions: { targetCpaMicros: enc(campaign.targetCpaMicros) } } : {}),
        ...(campaign.bidding === 'TARGET_CPA' && campaign.targetCpaMicros ? { targetCpa: { targetCpaMicros: enc(campaign.targetCpaMicros) } } : {}),
        ...(campaign.bidding === 'MAXIMIZE_CONVERSION_VALUE' && campaign.targetRoas ? { maximizeConversionValue: { targetRoas: campaign.targetRoas } } : {}),
        ...(campaign.bidding === 'TARGET_SPEND' && campaign.cpcCeilingMicros ? { targetSpend: { cpcBidCeilingMicros: enc(campaign.cpcCeilingMicros) } } : {}),
        ...(campaign.app ? { appCampaignSetting: campaign.app } : {}),
        ...(campaign.selective ? { selectiveOptimization: { conversionActions: campaign.selective } } : {}),
      },
      campaignBudget: {
        amountMicros: String(campaign.budgetMicros),
        explicitlyShared: Boolean(campaign.sharedBudget),
        referenceCount: campaign.sharedBudget ? 3 : 1,
      },
      metrics: {
        ...metricRow(campaign.metrics),
        ...(campaign.lostToBudget !== undefined ? { searchBudgetLostImpressionShare: campaign.lostToBudget, searchImpressionShare: 0.55 } : {}),
      },
    };
  }

  private query(query: string): Array<Record<string, unknown>> {
    const from = /FROM\s+(\w+)/i.exec(query)?.[1];
    const account = this.account;
    const cid = account.customerId;
    const campaignId = idFilter(query, 'campaign.id');
    const adGroupId = idFilter(query, 'ad_group.id');
    const statusMatch = /campaign\.status = '(\w+)'/.exec(query)?.[1];
    const campaignById = (id: string) => account.campaigns.find((campaign) => campaign.id === id);

    // Mirror real GAQL validation that previously only failed in production.
    if (/ORDER\s+BY[\s\S]*\.resource_name/i.test(query)) {
      throw new Error("PROHIBITED_FIELD_IN_ORDER_BY_CLAUSE: resource_name may not be used in ORDER BY.");
    }
    if (from === 'customer' && /WHERE[\s\S]*\b(campaign|ad_group)\./i.test(query)) {
      throw new Error("PROHIBITED_RESOURCE_TYPE_IN_WHERE_CLAUSE: Cannot filter on fields from the following resource: 'CAMPAIGN'.");
    }
    if (from === 'user_location_view') {
      const select = /SELECT([\s\S]*?)\bFROM\b/i.exec(query)?.[1] || '';
      const where = /\bWHERE\b([\s\S]*?)(?:\bORDER BY\b|\bLIMIT\b|$)/i.exec(query)?.[1] || '';
      for (const field of where.match(/\b(?:campaign|ad_group)\.\w+/g) || []) {
        if (!select.includes(field)) {
          throw new Error(`EXPECTED_REFERENCED_FIELD_IN_SELECT_CLAUSE: The following field must be present in SELECT clause: '${field}'.`);
        }
      }
    }

    switch (from) {
      case 'user_location_view':
        return account.campaigns
          .filter((campaign) => campaign.status !== 'REMOVED')
          .filter((campaign) => !campaignId || campaign.id === campaignId)
          .flatMap((campaign) => {
            const locations = account.campaignLocations.filter((location) => location.campaignId === campaign.id && !location.negative);
            const countries = locations
              .map((location) => location.geoTargetConstant.split('/').pop()!)
              .filter((id) => account.geoTargets.some((geo) => geo.id === id && geo.targetType === 'Country'));
            return countries.map((id, index) => {
              // Split delivery across targeted countries; the first country takes the larger share.
              const share = countries.length === 1 ? 1 : index === 0 ? 0.75 : 0.25 / (countries.length - 1);
              const m = campaign.metrics;
              return {
                campaign: { id: campaign.id, name: campaign.name },
                userLocationView: { countryCriterionId: id, targetingLocation: true },
                metrics: metricRow({
                  impressions: Math.round(m.impressions * share),
                  clicks: Math.round(m.clicks * share),
                  costMicros: Math.round(m.costMicros * share),
                  conversions: m.conversions * share,
                  conversionsValue: m.conversionsValue * share,
                }),
              };
            });
          });
      case 'customer':
        if (/metrics\./.test(query)) {
          const total = account.campaigns.reduce((sum, campaign) => {
            sum.impressions += campaign.metrics.impressions;
            sum.clicks += campaign.metrics.clicks;
            sum.costMicros += campaign.metrics.costMicros;
            sum.conversions += campaign.metrics.conversions;
            sum.conversionsValue += campaign.metrics.conversionsValue;
            return sum;
          }, metrics(0, 0, 0, 0, 0));
          return [{ metrics: metricRow(total) }];
        }
        return [{ customer: { id: cid, descriptiveName: account.name, currencyCode: account.currency, timeZone: account.timeZone, manager: false, testAccount: false } }];
      case 'campaign':
        return account.campaigns
          .filter((campaign) => campaign.status !== 'REMOVED')
          .filter((campaign) => !campaignId || campaign.id === campaignId)
          .filter((campaign) => !statusMatch || campaign.status === statusMatch)
          .map((campaign) => this.campaignRow(campaign));
      case 'ad_group':
        return account.adGroups
          .filter((group) => group.status !== 'REMOVED')
          .filter((group) => !campaignId || group.campaignId === campaignId)
          .filter((group) => !adGroupId || group.id === adGroupId)
          .filter((group) => {
            const name = /ad_group\.name = '([^']+)'/.exec(query)?.[1];
            return !name || group.name === name;
          })
          .map((group) => {
            const campaign = campaignById(group.campaignId)!;
            return {
              campaign: { id: campaign.id, name: campaign.name, status: campaign.status, biddingStrategyType: campaign.bidding, advertisingChannelType: campaign.channel },
              adGroup: {
                id: group.id, name: group.name, status: group.status, type: 'SEARCH_STANDARD', cpcBidMicros: enc(group.cpcBidMicros),
                audienceSetting: { useAudienceGrouped: group.groupedAudience },
                optimizedTargetingEnabled: group.optimizedTargeting,
                demandGenAdGroupSettings: account.adGroupSettings?.[group.id],
              },
              metrics: metricRow(group.metrics),
            };
          });
      case 'audience': {
        const audienceId = idFilter(query, 'audience.id');
        return (account.audiences || []).filter((audience) => !audienceId || audience.id === audienceId).map((audience) => ({
          audience: { ...audience, status: 'ENABLED', resourceName: `customers/${cid}/audiences/${audience.id}` },
        }));
      }
      case 'custom_audience': {
        const id = idFilter(query, 'custom_audience.id');
        return (account.customAudiences || []).filter((item) => !id || item.id === id).map((item) => ({ customAudience: { ...item, status: 'ENABLED' } }));
      }
      case 'user_interest': {
        const taxonomy = /taxonomy_type = '(\w+)'/.exec(query)?.[1];
        return (account.userInterests || []).filter((item) => !taxonomy || item.taxonomy === taxonomy).map((item) => ({
          userInterest: { userInterestId: item.id, name: item.name, taxonomyType: item.taxonomy },
        }));
      }
      case 'user_list':
        return (account.userLists || []).map((item) => ({ userList: item }));
      case 'life_event':
      case 'detailed_demographic':
        return [];
      case 'ad_group_criterion':
      case 'keyword_view': {
        if (/ad_group_criterion\.type = 'AUDIENCE'/.test(query)) {
          return (account.audienceCriteria || []).filter((item) => item.adGroupId === adGroupId && item.status !== 'REMOVED').map((item) => ({
            adGroupCriterion: { resourceName: `customers/${cid}/adGroupCriteria/${item.adGroupId}~${item.criterionId}`, audience: { audience: item.audience }, status: item.status },
          }));
        }
        const negative = /negative = TRUE/.test(query) ? true : /negative = FALSE/.test(query) ? false : undefined;
        const criterionId = idFilter(query, 'ad_group_criterion.criterion_id');
        return account.keywords
          .filter((keyword) => keyword.status !== 'REMOVED')
          .filter((keyword) => negative === undefined || Boolean(keyword.negative) === negative)
          .filter((keyword) => !adGroupId || keyword.adGroupId === adGroupId)
          .filter((keyword) => !criterionId || keyword.criterionId === criterionId)
          .filter((keyword) => !campaignId || account.adGroups.find((group) => group.id === keyword.adGroupId)?.campaignId === campaignId)
          .map((keyword) => {
            const group = account.adGroups.find((item) => item.id === keyword.adGroupId)!;
            const campaign = campaignById(group.campaignId)!;
            return {
              campaign: { id: campaign.id, name: campaign.name, biddingStrategyType: campaign.bidding },
              adGroup: { id: group.id, name: group.name },
              adGroupCriterion: {
                criterionId: keyword.criterionId,
                status: keyword.status,
                negative: Boolean(keyword.negative),
                keyword: { text: keyword.text, matchType: keyword.matchType },
                cpcBidMicros: enc(keyword.cpcBidMicros),
                effectiveCpcBidMicros: enc(keyword.cpcBidMicros ?? group.cpcBidMicros),
                qualityInfo: keyword.qualityScore ? { qualityScore: keyword.qualityScore } : undefined,
              },
              metrics: metricRow(keyword.metrics),
            };
          });
      }
      case 'campaign_criterion': {
        if (/campaign_criterion\.type\s*=\s*'LANGUAGE'/.test(query)) {
          return (account.campaignLanguages || [])
            .filter((item) => !campaignId || item.campaignId === campaignId)
            .map((item) => ({ campaignCriterion: { language: { languageConstant: item.languageConstant } } }));
        }
        if (/campaign_criterion\.type\s*=\s*'LOCATION'/.test(query)) {
          return account.campaignLocations
            .filter((loc) => !campaignId || loc.campaignId === campaignId)
            .map((loc) => ({
              campaignCriterion: {
                criterionId: loc.criterionId,
                resourceName: `customers/${cid}/campaignCriteria/${loc.campaignId}~${loc.criterionId}`,
                negative: loc.negative,
                location: { geoTargetConstant: loc.geoTargetConstant },
              },
            }));
        }
        return account.campaignNegatives
          .filter((negative) => !campaignId || negative.campaignId === campaignId)
          .map((negative) => ({
            campaignCriterion: { criterionId: negative.criterionId, keyword: { text: negative.text, matchType: negative.matchType } },
          }));
      }
      case 'language_constant':
        return LANGUAGES.map((language) => ({ languageConstant: { ...language, targetable: true } }));
      case 'asset': {
        const assetId = idFilter(query, 'asset.id');
        return (account.assets || [])
          .filter((asset) => asset.type === 'IMAGE' && (!assetId || asset.id === assetId))
          .map((asset) => ({
            asset: {
              id: asset.id,
              name: asset.name,
              type: asset.type,
              resourceName: `customers/${cid}/assets/${asset.id}`,
              imageAsset: { fullSize: { widthPixels: String(asset.width), heightPixels: String(asset.height) } },
            },
          }));
      }
      case 'geo_target_constant': {
        const matches = [...query.matchAll(/geoTargetConstants\/(\d+)/g)].map((m) => m[1]);
        const idEq = idFilter(query, 'geo_target_constant.id');
        if (idEq) matches.push(idEq);
        const idSet = new Set(matches);
        return account.geoTargets
          .filter((geo) => !idSet.size || idSet.has(geo.id))
          .map((geo) => ({
            geoTargetConstant: {
              id: geo.id,
              resourceName: `geoTargetConstants/${geo.id}`,
              name: geo.name,
              canonicalName: geo.canonicalName,
              countryCode: geo.countryCode,
              targetType: geo.targetType,
              status: geo.status,
            },
          }));
      }
      case 'search_term_view':
        return account.searchTerms
          .filter((term) => !campaignId || term.campaignId === campaignId)
          .filter((term) => !adGroupId || term.adGroupId === adGroupId)
          .map((term) => {
            const campaign = campaignById(term.campaignId)!;
            const group = account.adGroups.find((item) => item.id === term.adGroupId)!;
            return {
              campaign: { id: campaign.id, name: campaign.name },
              adGroup: { id: group.id, name: group.name },
              searchTermView: { searchTerm: term.term, status: term.status },
              metrics: metricRow(term.metrics),
            };
          });
      case 'conversion_action':
        return account.conversionActions.map((action) => ({
          conversionAction: {
            id: action.id,
            resourceName: `customers/${cid}/conversionActions/${action.id}`,
            name: action.name,
            category: action.category,
            origin: action.origin,
            type: action.type,
            status: action.status,
            primaryForGoal: action.primaryForGoal,
            includeInConversionsMetric: action.primaryForGoal,
          },
        }));
      case 'campaign_conversion_goal':
        return account.campaignGoals
          .filter((goal) => !campaignId || goal.campaignId === campaignId)
          .map((goal) => ({ campaignConversionGoal: { category: goal.category, origin: goal.origin, biddable: goal.biddable } }));
      case 'conversion_goal_campaign_config': {
        const config = account.goalConfigs[campaignId || ''] || { level: 'CUSTOMER' };
        return [{ conversionGoalCampaignConfig: { goalConfigLevel: config.level, customConversionGoal: config.customGoal } }];
      }
      case 'custom_conversion_goal': {
        const goalId = idFilter(query, 'custom_conversion_goal.id');
        return account.customGoals
          .filter((goal) => !goalId || goal.id === goalId)
          .filter((goal) => goal.status === 'ENABLED' || goalId)
          .map((goal) => ({
            customConversionGoal: {
              id: goal.id,
              resourceName: `customers/${cid}/customConversionGoals/${goal.id}`,
              name: goal.name,
              status: goal.status,
              conversionActions: goal.actions,
            },
          }));
      }
      default:
        throw new Error(`Fake does not support FROM ${from}`);
    }
  }

  private idFromResource(resource: string) {
    return resource.split('/').pop() || '';
  }

  private applyCampaignUpdate(update: Record<string, any>) {
    const campaign = this.account.campaigns.find((item) => item.id === this.idFromResource(update.resourceName));
    if (!campaign) throw new Error('campaign not found');
    if (update.status) campaign.status = update.status;
    if (update.name) campaign.name = update.name;
    if (update.networkSettings) campaign.network = { ...(campaign.network || ({} as any)), ...update.networkSettings };
    if (update.geoTargetTypeSetting) campaign.geoTargetTypeSetting = { ...(campaign.geoTargetTypeSetting || {}), ...update.geoTargetTypeSetting };
    if (update.startDateTime) campaign.startDateTime = update.startDateTime;
    if (update.endDateTime) campaign.endDateTime = update.endDateTime;
    if (update.manualCpc) campaign.bidding = 'MANUAL_CPC';
    if (update.targetSpend) {
      campaign.bidding = 'TARGET_SPEND';
      campaign.cpcCeilingMicros = update.targetSpend.cpcBidCeilingMicros ? Number(update.targetSpend.cpcBidCeilingMicros) : undefined;
    }
    if (update.maximizeConversions) {
      campaign.bidding = 'MAXIMIZE_CONVERSIONS';
      campaign.targetCpaMicros = update.maximizeConversions.targetCpaMicros ? Number(update.maximizeConversions.targetCpaMicros) : undefined;
    }
    if (update.maximizeConversionValue) {
      campaign.bidding = 'MAXIMIZE_CONVERSION_VALUE';
      campaign.targetRoas = update.maximizeConversionValue.targetRoas;
    }
    if (update.targetCpa) {
      campaign.targetCpaMicros = Number(update.targetCpa.targetCpaMicros);
      if (campaign.channel === 'DEMAND_GEN') campaign.bidding = 'TARGET_CPA';
    }
    if (update.targetRoas && campaign.channel === 'DEMAND_GEN') {
      campaign.bidding = 'TARGET_ROAS';
      campaign.targetRoas = update.targetRoas.targetRoas;
    }
    if (update.selectiveOptimization) campaign.selective = update.selectiveOptimization.conversionActions;
  }

  private mutateCombined(body: any) {
    const cid = this.account.customerId;
    const temp = new Map<string, string>();
    const real = (name: string) => temp.get(name) || name;
    const responses: Array<Record<string, unknown>> = [];
    for (const operation of body.mutateOperations || []) {
      const [kind, value] = Object.entries(operation)[0] as [string, any];
      if (kind === 'campaignBudgetOperation') {
        const id = String(this.nextId++);
        temp.set(value.create.resourceName, `customers/${cid}/campaignBudgets/${id}`);
        this.pendingBudget = { id, amount: Number(value.create.amountMicros) };
        responses.push({ campaignBudgetResult: { resourceName: `customers/${cid}/campaignBudgets/${id}` } });
      } else if (kind === 'campaignOperation') {
        const create = value.create;
        if (this.account.campaigns.some((item) => item.name === create.name)) throw new Error('DUPLICATE_CAMPAIGN_NAME');
        const id = String(this.nextId++);
        temp.set(create.resourceName, `customers/${cid}/campaigns/${id}`);
        const budget = this.pendingBudget!;
        this.account.campaigns.push({
          id,
          name: create.name,
          status: create.status,
          channel: create.advertisingChannelType,
          subType: create.advertisingChannelSubType,
          bidding: create.manualCpc
            ? 'MANUAL_CPC'
            : create.targetSpend
            ? 'TARGET_SPEND'
            : create.maximizeConversions
            ? 'MAXIMIZE_CONVERSIONS'
            : create.maximizeConversionValue
            ? 'MAXIMIZE_CONVERSION_VALUE'
            : create.targetCpa
            ? 'TARGET_CPA'
            : create.targetRoas
            ? 'TARGET_ROAS'
            : 'UNKNOWN',
          budgetId: budget.id,
          budgetMicros: budget.amount,
          metrics: metrics(0, 0, 0),
          network: create.networkSettings,
          geoTargetTypeSetting: create.geoTargetTypeSetting,
          cpcCeilingMicros: create.targetSpend?.cpcBidCeilingMicros ? Number(create.targetSpend.cpcBidCeilingMicros) : undefined,
          targetCpaMicros: create.maximizeConversions?.targetCpaMicros
            ? Number(create.maximizeConversions.targetCpaMicros)
            : create.targetCpa?.targetCpaMicros
            ? Number(create.targetCpa.targetCpaMicros)
            : undefined,
          app: create.appCampaignSetting,
          selective: create.selectiveOptimization?.conversionActions,
          demandGenCampaignSettings: create.demandGenCampaignSettings,
        });
        responses.push({ campaignResult: { resourceName: `customers/${cid}/campaigns/${id}` } });
      } else if (kind === 'adGroupOperation') {
        if (value.update) {
          const id = this.idFromResource(value.update.resourceName);
          const controls = value.update.demandGenAdGroupSettings.channelControls;
          this.account.adGroupSettings![id] = { channelControls: { ...controls, channelConfig: controls.selectedChannels ? 'SELECTED_CHANNELS' : 'CHANNEL_STRATEGY' } };
          responses.push({ adGroupResult: { resourceName: value.update.resourceName } });
          continue;
        }
        const create = value.create;
        const id = String(this.nextId++);
        temp.set(create.resourceName, `customers/${cid}/adGroups/${id}`);
        this.account.adGroups.push({
          id,
          campaignId: this.idFromResource(real(create.campaign)),
          name: create.name,
          status: create.status,
          cpcBidMicros: create.cpcBidMicros ? Number(create.cpcBidMicros) : undefined,
          groupedAudience: create.audienceSetting?.useAudienceGrouped,
          metrics: metrics(0, 0, 0),
        });
        if (create.demandGenAdGroupSettings) {
          const controls = create.demandGenAdGroupSettings.channelControls;
          this.account.adGroupSettings![id] = { channelControls: { ...controls, channelConfig: controls.selectedChannels ? 'SELECTED_CHANNELS' : 'CHANNEL_STRATEGY' } };
        }
        responses.push({ adGroupResult: { resourceName: `customers/${cid}/adGroups/${id}` } });
      } else if (kind === 'assetOperation') {
        const create = value.create;
        const id = String(this.nextId++);
        if (!create.youtubeVideoAsset?.youtubeVideoId && !create.imageAsset?.data) throw new Error('ASSET_DATA_MISSING');
        temp.set(create.resourceName, `customers/${cid}/assets/${id}`);
        this.account.assets!.push({
          id,
          name: create.name,
          type: create.youtubeVideoAsset ? 'YOUTUBE_VIDEO' : 'IMAGE',
          youtubeVideoId: create.youtubeVideoAsset?.youtubeVideoId,
          data: create.imageAsset?.data,
        });
        responses.push({ assetResult: { resourceName: `customers/${cid}/assets/${id}` } });
      } else if (kind === 'adGroupCriterionOperation') {
        const create = value.create;
        const resource = value.remove || value.update?.resourceName;
        if (resource) {
          const [groupId, criterionId] = this.idFromResource(resource).split('~');
          const criterion = this.account.audienceCriteria?.find((item) => item.adGroupId === groupId && item.criterionId === criterionId);
          if (!criterion) throw new Error('AUDIENCE_CRITERION_NOT_FOUND');
          criterion.status = value.remove ? 'REMOVED' : value.update.status;
          responses.push({ adGroupCriterionResult: { resourceName: resource } });
          continue;
        }
        const id = String(this.nextId++);
        if (create.audience) {
          const adGroupId = this.idFromResource(real(create.adGroup));
          if (!this.account.adGroups.find((group) => group.id === adGroupId)?.groupedAudience) throw new Error('GROUPED_AUDIENCE_REQUIRED');
          (this.account.audienceCriteria ??= []).push({ adGroupId, criterionId: id, status: create.status, audience: real(create.audience.audience) });
          responses.push({ adGroupCriterionResult: { resourceName: `customers/${cid}/adGroupCriteria/${adGroupId}~${id}` } });
          continue;
        }
        this.account.keywords.push({
          adGroupId: this.idFromResource(real(create.adGroup)),
          criterionId: id,
          text: create.keyword.text,
          matchType: create.keyword.matchType,
          status: create.status || 'ENABLED',
          negative: Boolean(create.negative),
          metrics: metrics(0, 0, 0),
        });
        responses.push({ adGroupCriterionResult: { resourceName: `customers/${cid}/adGroupCriteria/x~${id}` } });
      } else if (kind === 'adGroupAdOperation') {
        const create = value.create;
        const ad = JSON.parse(JSON.stringify(create.ad || {}));
        const responsive = ad.demandGenVideoResponsiveAd;
        if (responsive) {
          for (const link of [...(responsive.videos || []), ...(responsive.logoImages || [])]) {
            link.asset = real(link.asset);
            if (!this.account.assets!.some((asset) => link.asset === `customers/${cid}/assets/${asset.id}`)) throw new Error('ASSET_NOT_FOUND');
          }
        }
        this.account.ads!.push({ adGroupId: this.idFromResource(real(create.adGroup)), ad });
        responses.push({ adGroupAdResult: { resourceName: `customers/${cid}/adGroupAds/x~${this.nextId++}` } });
      } else if (kind === 'campaignCriterionOperation') {
        const create = value.create;
        const resolvedCampaignId = this.idFromResource(real(create.campaign));
        const id = String(this.nextId++);
        if (create.language?.languageConstant) {
          this.account.campaignLanguages!.push({ campaignId: resolvedCampaignId, languageConstant: create.language.languageConstant });
        } else if (create.location?.geoTargetConstant) {
          this.account.campaignLocations.push({
            campaignId: resolvedCampaignId,
            criterionId: id,
            geoTargetConstant: create.location.geoTargetConstant,
            negative: Boolean(create.negative),
          });
        } else if (create.keyword) {
          this.account.campaignNegatives.push({
            campaignId: resolvedCampaignId,
            criterionId: id,
            text: create.keyword.text,
            matchType: create.keyword.matchType,
          });
        }
        responses.push({ campaignCriterionResult: { resourceName: `customers/${cid}/campaignCriteria/${resolvedCampaignId}~${id}` } });
      } else if (kind === 'audienceOperation') {
        const create = value.create;
        if ((this.account.audiences || []).some((item) => item.name === create.name)) throw new Error('DUPLICATE_AUDIENCE_NAME');
        const id = String(this.nextId++);
        temp.set(create.resourceName, `customers/${cid}/audiences/${id}`);
        (this.account.audiences ??= []).push({ id, name: create.name, description: create.description, dimensions: create.dimensions, exclusionDimension: create.exclusionDimension });
        responses.push({ audienceResult: { resourceName: `customers/${cid}/audiences/${id}` } });
      } else if (kind === 'conversionGoalCampaignConfigOperation') {
        const campaignId = this.idFromResource(value.update.resourceName);
        this.account.goalConfigs[campaignId] = { level: 'CAMPAIGN', customGoal: value.update.customConversionGoal };
        responses.push({ conversionGoalCampaignConfigResult: { resourceName: value.update.resourceName } });
      } else if (kind === 'campaignConversionGoalOperation') {
        const [campaignId, category, origin] = this.idFromResource(value.update.resourceName).split('~');
        const goal = this.account.campaignGoals.find((item) => item.campaignId === campaignId && item.category === category && item.origin === origin);
        if (!goal) throw new Error('RESOURCE_NOT_FOUND');
        goal.biddable = value.update.biddable;
        this.account.goalConfigs[campaignId] = { ...(this.account.goalConfigs[campaignId] || {}), level: 'CAMPAIGN' };
        responses.push({ campaignConversionGoalResult: { resourceName: value.update.resourceName } });
      } else {
        throw new Error(`Fake does not support ${kind}`);
      }
    }
    return { mutateOperationResponses: responses };
  }

  private mutate(service: string, body: any) {
    if (this.dropWrites) return { results: [], mutateOperationResponses: [] };
    if (service === 'googleAds') return this.mutateCombined(body);

    const cid = this.account.customerId;
    const results: Array<Record<string, unknown>> = [];
    for (const operation of body.operations || []) {
      const update = operation.update;
      const create = operation.create;
      switch (service) {
        case 'campaigns':
          this.applyCampaignUpdate(update);
          break;
        case 'campaignBudgets':
          for (const campaign of this.account.campaigns.filter((item) => item.budgetId === this.idFromResource(update.resourceName))) {
            campaign.budgetMicros = Number(update.amountMicros);
          }
          break;
        case 'adGroups': {
          const group = this.account.adGroups.find((item) => item.id === this.idFromResource(update.resourceName))!;
          if (update.status) group.status = update.status;
          if (update.cpcBidMicros) group.cpcBidMicros = Number(update.cpcBidMicros);
          if (update.name) group.name = update.name;
          break;
        }
        case 'adGroupCriteria': {
          if (create) {
            const id = String(this.nextId++);
            this.account.keywords.push({
              adGroupId: this.idFromResource(create.adGroup),
              criterionId: id,
              text: create.keyword.text,
              matchType: create.keyword.matchType,
              status: create.status || 'ENABLED',
              negative: Boolean(create.negative),
              cpcBidMicros: create.cpcBidMicros ? Number(create.cpcBidMicros) : undefined,
              metrics: metrics(0, 0, 0),
            });
            results.push({ resourceName: `customers/${cid}/adGroupCriteria/${this.idFromResource(create.adGroup)}~${id}` });
            continue;
          }
          const [groupId, criterionId] = this.idFromResource(update.resourceName).split('~');
          const keyword = this.account.keywords.find((item) => item.adGroupId === groupId && item.criterionId === criterionId)!;
          if (update.status) keyword.status = update.status;
          if (String(operation.updateMask).includes('cpcBidMicros')) keyword.cpcBidMicros = update.cpcBidMicros ? Number(update.cpcBidMicros) : undefined;
          break;
        }
        case 'campaignCriteria': {
          if (operation.remove) {
            const [campId, critId] = this.idFromResource(operation.remove).split('~');
            this.account.campaignLocations = this.account.campaignLocations.filter(
              (item) => !(item.campaignId === campId && item.criterionId === critId)
            );
            this.account.campaignNegatives = this.account.campaignNegatives.filter(
              (item) => !(item.campaignId === campId && item.criterionId === critId)
            );
            results.push({ resourceName: operation.remove });
            continue;
          }
          const campId = this.idFromResource(create.campaign);
          const id = String(this.nextId++);
          if (create.location?.geoTargetConstant) {
            this.account.campaignLocations.push({
              campaignId: campId,
              criterionId: id,
              geoTargetConstant: create.location.geoTargetConstant,
              negative: Boolean(create.negative),
            });
          } else {
            this.account.campaignNegatives.push({
              campaignId: campId,
              criterionId: id,
              text: create.keyword.text,
              matchType: create.keyword.matchType,
            });
          }
          results.push({ resourceName: `customers/${cid}/campaignCriteria/${campId}~${id}` });
          continue;
        }
        case 'customAudiences': {
          const id = String(this.nextId++);
          (this.account.customAudiences ??= []).push({ id, name: create.name, type: create.type, members: create.members });
          results.push({ resourceName: `customers/${cid}/customAudiences/${id}` });
          continue;
        }
        case 'customConversionGoals': {
          const id = String(this.nextId++);
          this.account.customGoals.push({ id, name: create.name, actions: create.conversionActions, status: 'ENABLED' });
          results.push({ resourceName: `customers/${cid}/customConversionGoals/${id}` });
          continue;
        }
        case 'conversionGoalCampaignConfigs': {
          const campaignId = this.idFromResource(update.resourceName);
          this.account.goalConfigs[campaignId] =
            update.goalConfigLevel === 'CUSTOMER' ? { level: 'CUSTOMER' } : { level: 'CAMPAIGN', customGoal: update.customConversionGoal };
          break;
        }
        case 'campaignConversionGoals': {
          const [campaignId, category, origin] = this.idFromResource(update.resourceName).split('~');
          const goal = this.account.campaignGoals.find((item) => item.campaignId === campaignId && item.category === category && item.origin === origin)!;
          goal.biddable = update.biddable;
          break;
        }
        default:
          throw new Error(`Fake does not support service ${service}`);
      }
      results.push({ resourceName: update?.resourceName || create?.resourceName });
    }
    return { results };
  }
}
