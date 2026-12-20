import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeGoogleAds } from './helpers/fake-google-ads';
import {
  invalidateGaqlCache,
  newRequestStats,
  previousPeriod,
  resolveDateRange,
  runGaql,
  type GoogleAdsContext,
} from '@/lib/google-ads/gaql';
import { searchLocations } from '@/lib/google-ads/geo';
import { listCampaignCreatives } from '@/lib/google-ads/creatives';
import {
  getCampaignDetails,
  getConversionSetup,
  getPerformance,
  getSearchTerms,
  listCampaigns,
  listKeywords,
  resolveCampaign,
  runDiagnostics,
} from '@/lib/google-ads/reporting';
import { fromGoogleAdsFailure } from '@/lib/mcp/errors';
import { describeGoogleAdsFailure } from '@/lib/google-ads/errors';
import { googleAdsErrorBody } from './helpers/fake-google-ads';

let fake: FakeGoogleAds;
let context: GoogleAdsContext;

beforeEach(() => {
  fake = new FakeGoogleAds();
  vi.stubGlobal('fetch', fake.fetch);
  invalidateGaqlCache();
  context = {
    customerId: '1234567890',
    accessToken: 'token',
    currency: 'USD',
    accountName: 'Acme Outdoors',
    stats: newRequestStats(),
  };
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('date ranges', () => {
  const now = new Date('2026-11-11T15:00:00Z');

  it('follows the Google Ads convention of complete days ending yesterday', () => {
    expect(resolveDateRange({ dateRange: 'LAST_7_DAYS' }, 'UTC', now)).toMatchObject({ startDate: '2026-11-04', endDate: '2026-11-10' });
    expect(resolveDateRange({ dateRange: 'LAST_30_DAYS' }, 'UTC', now)).toMatchObject({ startDate: '2026-10-12', endDate: '2026-11-10' });
    expect(resolveDateRange({}, 'UTC', now).label).toBe('last 30 days');
  });

  it('handles calendar months and explicit ranges', () => {
    expect(resolveDateRange({ dateRange: 'LAST_MONTH' }, 'UTC', now)).toMatchObject({ startDate: '2026-10-01', endDate: '2026-10-31' });
    expect(resolveDateRange({ dateRange: 'THIS_MONTH' }, 'UTC', now)).toMatchObject({ startDate: '2026-11-01', endDate: '2026-11-11' });
    expect(resolveDateRange({ startDate: '2026-09-10', endDate: '2026-09-01' }, 'UTC', now)).toMatchObject({ startDate: '2026-09-01', endDate: '2026-09-10' });
  });

  it('uses the account time zone for "today"', () => {
    const lateUtc = new Date('2026-11-11T02:00:00Z');
    expect(resolveDateRange({ dateRange: 'TODAY' }, 'America/Los_Angeles', lateUtc).startDate).toBe('2026-11-10');
  });

  it('computes an equal previous period', () => {
    expect(previousPeriod({ startDate: '2026-11-04', endDate: '2026-11-10', label: '' })).toMatchObject({ startDate: '2026-10-28', endDate: '2026-11-03' });
  });
});

describe('GAQL gateway', () => {
  it('caches identical reads briefly and invalidates after a mutation', async () => {
    await runGaql(context, 'SELECT campaign.id FROM campaign');
    await runGaql(context, 'SELECT   campaign.id   FROM campaign');
    expect(fake.queries('campaign')).toHaveLength(1);
    expect(context.stats).toMatchObject({ requests: 1, cacheHits: 1 });

    invalidateGaqlCache('1234567890');
    await runGaql(context, 'SELECT campaign.id FROM campaign');
    expect(fake.queries('campaign')).toHaveLength(2);
  });

  it('bypasses the cache for fresh reads', async () => {
    await runGaql(context, 'SELECT campaign.id FROM campaign');
    await runGaql(context, 'SELECT campaign.id FROM campaign', { cacheTtlMs: 0 });
    expect(fake.queries('campaign')).toHaveLength(2);
  });

  it('turns Google Ads failures into structured, classified errors', () => {
    const info = describeGoogleAdsFailure(googleAdsErrorBody('REQUIRED', 'fieldError', 'The field is required.', 'operations.create.name'), 400, '');
    const error = fromGoogleAdsFailure(info).payload;
    expect(error).toMatchObject({ code: 'invalid_argument', google_ads_code: 'REQUIRED', google_ads_error_type: 'fieldError' });
    expect(error.field_path).toContain('name');

    const restricted = fromGoogleAdsFailure(describeGoogleAdsFailure(googleAdsErrorBody('OPERATION_NOT_PERMITTED_FOR_CAMPAIGN_TYPE', 'mutateError', 'Not allowed.'), 400, '')).payload;
    expect(restricted.code).toBe('api_restriction');

    const permission = fromGoogleAdsFailure(describeGoogleAdsFailure(googleAdsErrorBody('USER_PERMISSION_DENIED', 'authorizationError', 'Denied'), 403, '')).payload;
    expect(permission.code).toBe('permission');

    const quota = fromGoogleAdsFailure({ error: 'Too many requests', statusCode: 429, isQuotaExhausted: true }).payload;
    expect(quota).toMatchObject({ code: 'quota', retryable: true });
  });
});

describe('reporting', () => {
  it('reports a campaign requested at account level and breaks it down by named country', async () => {
    const result = await getPerformance(context, { level: 'account', campaignId: '111', breakdown: 'country', dateRange: 'LAST_7_DAYS' }) as any;
    expect(result.scope).toMatchObject({ level: 'campaign', campaignId: '111', campaignType: 'SEARCH' });
    expect(result.totals.cost).toBe(900);
    expect(result.rows.map((row: any) => [row.country, row.metrics.cost])).toEqual([['United States', 675], ['Canada', 225]]);
    expect(result.countryCoverage.note).toMatch(/physical locations/);
    expect(fake.queries('customer').filter((request) => /WHERE/.test(request.query || ''))).toHaveLength(0);
    await expect(getPerformance(context, { level: 'keyword', breakdown: 'country' })).rejects.toMatchObject({ payload: { code: 'invalid_argument' } });
  });
  it('reads Performance Max asset group links and reports incomplete coverage', async () => {
    fake.account.campaigns[0].channel = 'PERFORMANCE_MAX';
    const queries: string[] = [];
    vi.stubGlobal('fetch', async (input: unknown, init?: RequestInit) => {
      const { query } = JSON.parse(String(init?.body)) as { query: string };
      queries.push(query);
      if (query.includes('FROM asset_group_asset ')) {
        return Response.json([{ results: ['8', '9'].map((id) => ({
          assetGroup: { id: '456', name: 'Boots', status: 'ENABLED' },
          assetGroupAsset: { fieldType: 'YOUTUBE_VIDEO', status: 'ENABLED' },
          asset: { id, type: 'YOUTUBE_VIDEO', youtubeVideoAsset: { youtubeVideoId: 'sample12345' } },
        })) }]);
      }
      if (query.includes('FROM campaign_asset ')) return Response.json([]);
      return fake.fetch(input, init);
    });
    const result = await listCampaignCreatives(context, { campaignId: '111', assetGroupId: '456', limit: 1 });
    expect(queries.find((query) => query.includes('FROM asset_group_asset '))).toContain("campaign.id = 111 AND asset_group.status != 'REMOVED' AND asset_group_asset.status != 'REMOVED' AND asset_group.id = 456");
    expect(queries.some((query) => query.includes('FROM ad_group_ad '))).toBe(false);
    expect(result).toMatchObject({
      assetGroupAssets: {
        items: [{ assetGroupId: '456', assetId: '8', fieldType: 'YOUTUBE_VIDEO', youtubeVideoId: 'sample12345' }],
        hasMore: true,
      },
      campaignAssets: { items: [], hasMore: false },
    });
  });

  it('reads Demand Gen video ad copy and resolves its YouTube video', async () => {
    fake.account.campaigns[0].channel = 'DEMAND_GEN' as never;
    vi.stubGlobal('fetch', async (input: unknown, init?: RequestInit) => {
      const { query } = JSON.parse(String(init?.body)) as { query: string };
      if (query.includes('FROM ad_group_ad ')) {
        expect(query).toContain('ad_group_ad.ad.demand_gen_video_responsive_ad.videos');
        return Response.json([{ results: [{
          adGroup: { id: '201', name: 'Ad group 1', status: 'ENABLED' },
          adGroupAd: { status: 'ENABLED', ad: { id: '9', type: 'DEMAND_GEN_VIDEO_RESPONSIVE_AD', demandGenVideoResponsiveAd: {
            headlines: [{ text: 'Audit your ads free' }], videos: [{ asset: 'customers/1234567890/assets/31' }],
          } } },
        }] }]);
      }
      if (query.includes('FROM campaign_asset ')) return Response.json([]);
      if (query.includes('FROM asset ')) {
        return Response.json([{ results: [{ asset: {
          resourceName: 'customers/1234567890/assets/31', id: '31', type: 'YOUTUBE_VIDEO',
          youtubeVideoAsset: { youtubeVideoId: 'vid00000001', youtubeVideoTitle: 'AdOptimize demo' },
        } }] }]);
      }
      return fake.fetch(input, init);
    });
    const result = await listCampaignCreatives(context, { campaignId: '111' }) as any;
    expect(result.ads.items[0].creative.headlines).toEqual([{ text: 'Audit your ads free' }]);
    expect(result.referencedAssets[0]).toMatchObject({ youtubeVideoId: 'vid00000001', youtubeVideoTitle: 'AdOptimize demo' });
  });

  it('rejects invalid filters and preserves query errors rather than calling assets missing', async () => {
    await expect(listCampaignCreatives(context, { campaignId: '111', adGroupId: '1 OR 1=1' }))
      .rejects.toMatchObject({ payload: { code: 'invalid_argument' } });
    expect(fake.requests).toEqual([]);
    fake.failNext((request) => request.from === 'ad_group_ad', 'USER_PERMISSION_DENIED', 'authorizationError');
    await expect(listCampaignCreatives(context, { campaignId: '111' })).rejects.toMatchObject({
      info: { googleAdsError: { code: 'USER_PERMISSION_DENIED' } },
    });
  });

  it('lists every campaign with real IDs, including ones without metrics', async () => {
    const result = await listCampaigns(context, { dateRange: 'LAST_30_DAYS' });
    expect(result.totalCampaigns).toBe(4);
    expect(result.campaigns.map((campaign) => campaign.id)).toEqual(expect.arrayContaining(['111', '222', '333', '444']));
    const brand = result.campaigns.find((campaign) => campaign.id === '111')!;
    expect(brand).toMatchObject({ dailyBudget: 50, lostToBudget: 32, bidding: 'MANUAL_CPC' });
    expect(brand.metrics).toMatchObject({ cost: 900, conversions: 60, cpa: 15 });
    expect(result.campaigns.find((campaign) => campaign.id === '333')!.metrics.cpa).toBeNull();
    expect(result.dateRange.startDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(result.currency).toBe('USD');
  });

  it('flags ambiguous names instead of guessing', async () => {
    await expect(resolveCampaign(context, { campaignName: 'hiking boots' })).rejects.toMatchObject({
      payload: { code: 'ambiguous', candidates: expect.arrayContaining([expect.objectContaining({ id: '222' }), expect.objectContaining({ id: '333' })]) },
    });
    await expect(resolveCampaign(context, { campaignName: 'Generic - Hiking Boots' })).resolves.toMatchObject({ id: '222' });
    await expect(resolveCampaign(context, { campaignId: '999' })).rejects.toMatchObject({ payload: { code: 'not_found' } });
  });

  it('compares a period with the previous one', async () => {
    const result = (await getPerformance(context, { level: 'campaign', compareToPrevious: true })) as any;
    expect(result.comparison.previousRange.endDate < result.dateRange.startDate).toBe(true);
    expect(result.rows[0].previous).toBeDefined();
    expect(fake.queries('campaign').length).toBe(2);
  });

  it('finds non-converting search terms with their status', async () => {
    const result = await getSearchTerms(context, { campaignId: '222', filter: 'NON_CONVERTING' });
    expect(result.searchTerms.map((term) => term.searchTerm)).toEqual(['hiking boots repair', 'cheap hiking boots used']);
    expect(result.totalsForFilteredTerms.cost).toBe(420);
  });

  it('lists keywords with bids and quality score', async () => {
    const result = await listKeywords(context, { campaignId: '222', filter: 'LOW_QUALITY' });
    expect(result.keywords).toHaveLength(1);
    expect(result.keywords[0]).toMatchObject({ keyword: 'hiking boots', qualityScore: 3, effectiveMaxCpc: 2, adGroupId: '5002', criterionId: '7002' });
  });

  it('explains the three conversion layers for a campaign', async () => {
    const result = (await getConversionSetup(context, { campaignId: '444' })) as any;
    expect(result.conversionActions).toHaveLength(4);
    expect(result.campaign).toMatchObject({ campaignId: '444', channel: 'MULTI_CHANNEL', goalConfigLevel: 'CUSTOMER' });
    expect(result.campaign.appSelectiveOptimization).toEqual([]);
    expect(result.explanation.join(' ')).toMatch(/custom conversion goal/i);
  });

  it('produces evidence-backed diagnostics', async () => {
    const result = (await runDiagnostics(context, {})) as any;
    const types = result.findings.map((finding: any) => finding.type);
    expect(types).toEqual(expect.arrayContaining(['limited_by_budget', 'non_converting_search_terms', 'low_quality_score_keywords', 'high_cpa_campaign']));
    const budget = result.findings.find((finding: any) => finding.type === 'limited_by_budget');
    expect(budget.evidence.impressionShareLostToBudgetPercent).toBe(32);
  });

  it('reads campaign locations in getCampaignDetails and searches geo targets via searchLocations', async () => {
    const details = (await getCampaignDetails(context, { campaignId: '111' })) as any;
    expect(details.campaign.locations.targeted.map((l: any) => l.name)).toEqual(['Canada', 'United States']);
    expect(details.campaign.locations.excluded).toEqual([]);

    const searched = await searchLocations(context, { query: 'London' });
    expect(searched.totalFound).toBe(2);
    expect(searched.locations.map((l) => l.canonicalName)).toEqual([
      'London,England,United Kingdom',
      'London,Ontario,Canada',
    ]);

    const filtered = await searchLocations(context, { query: 'London', countryCode: 'GB' });
    expect(filtered.locations).toHaveLength(1);
    expect(filtered.locations[0].id).toBe('1006886');
  });
});
