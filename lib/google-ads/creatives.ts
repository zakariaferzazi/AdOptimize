import { invalidArgument } from '@/lib/mcp/errors';
import { cleanId, gaqlString, runGaql, type GoogleAdsContext } from './gaql';
import { resolveCampaign } from './reporting';

const ASSET_FIELDS = `asset.id, asset.type, asset.name, asset.text_asset.text,
  asset.sitelink_asset.link_text, asset.youtube_video_asset.youtube_video_id,
  asset.youtube_video_asset.youtube_video_title, asset.image_asset.full_size.url`;

// Note: GAQL rejects ORDER BY on resource_name fields, so these reads are unordered.
const AD_CREATIVE_FIELDS: Record<string, string[]> = {
  responsive_search_ad: ['headlines', 'descriptions'],
  app_ad: ['headlines', 'descriptions', 'images', 'youtube_videos', 'html5_media_bundles'],
  responsive_display_ad: [
    'headlines', 'long_headline', 'descriptions', 'business_name', 'marketing_images',
    'square_marketing_images', 'logo_images', 'square_logo_images', 'youtube_videos',
  ],
  video_responsive_ad: ['headlines', 'long_headlines', 'descriptions', 'call_to_actions', 'videos', 'companion_banners'],
  video_ad: ['video.asset', 'in_stream.action_headline', 'in_stream.action_button_label'],
  demand_gen_video_responsive_ad: [
    'headlines', 'long_headlines', 'descriptions', 'videos', 'logo_images', 'call_to_actions', 'business_name',
  ],
  demand_gen_multi_asset_ad: [
    'headlines', 'descriptions', 'marketing_images', 'square_marketing_images', 'portrait_marketing_images',
    'logo_images', 'business_name', 'call_to_action_text',
  ],
  demand_gen_carousel_ad: ['headline', 'description', 'carousel_cards', 'logo_image', 'business_name'],
  demand_gen_product_ad: ['headline', 'description', 'logo_image'],
};

const ASSET_RESOURCE = /^customers\/\d+\/assets\/\d+$/;
const MAX_REFERENCED_ASSETS = 50;

function optionalId(value: unknown, field: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) throw invalidArgument(`${field} must be a numeric ID.`);
  return value;
}

function page<T>(rows: T[], limit: number) {
  return { items: rows.slice(0, limit), hasMore: rows.length > limit };
}

function collectAssetNames(value: unknown, found: Set<string>) {
  if (typeof value === 'string') {
    if (ASSET_RESOURCE.test(value)) found.add(value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectAssetNames(item, found);
  } else if (value && typeof value === 'object') {
    for (const item of Object.values(value)) collectAssetNames(item, found);
  }
}

function assetDetails(asset: {
  id?: string;
  type?: string;
  name?: string;
  textAsset?: { text?: string };
  sitelinkAsset?: { linkText?: string };
  youtubeVideoAsset?: { youtubeVideoId?: string; youtubeVideoTitle?: string };
  imageAsset?: { fullSize?: { url?: string } };
} | undefined) {
  return {
    assetId: cleanId(asset?.id),
    assetType: asset?.type,
    name: asset?.name,
    text: asset?.textAsset?.text ?? asset?.sitelinkAsset?.linkText,
    youtubeVideoId: asset?.youtubeVideoAsset?.youtubeVideoId,
    youtubeVideoTitle: asset?.youtubeVideoAsset?.youtubeVideoTitle,
    imageUrl: asset?.imageAsset?.fullSize?.url,
  };
}

export async function listCampaignCreatives(context: GoogleAdsContext, args: Record<string, unknown>) {
  const adGroupId = optionalId(args.adGroupId, 'adGroupId');
  const assetGroupId = optionalId(args.assetGroupId, 'assetGroupId');
  const adId = optionalId(args.adId, 'adId');
  const limit = args.limit ?? 10;
  if (typeof limit !== 'number' || !Number.isInteger(limit) || limit < 1 || limit > 25) {
    throw invalidArgument('Choose an integer limit between 1 and 25.');
  }
  const campaign = await resolveCampaign(context, args);
  const isPmax = campaign.channel === 'PERFORMANCE_MAX';
  if (isPmax ? Boolean(adGroupId || adId) : Boolean(assetGroupId)) {
    throw invalidArgument(isPmax
      ? 'Performance Max uses asset groups. Use assetGroupId instead of adGroupId or adId.'
      : 'This campaign uses ads and ad groups. Use adGroupId or adId instead of assetGroupId.');
  }

  const campaignAssetFilter = gaqlString(`customers/${cleanId(context.customerId)}/campaigns/${campaign.id}`);
  const campaignAssetsQuery = `SELECT campaign_asset.field_type, campaign_asset.status, ${ASSET_FIELDS}
    FROM campaign_asset
    WHERE campaign_asset.campaign = ${campaignAssetFilter} AND campaign_asset.status != 'REMOVED'
    LIMIT ${limit + 1}`;
  const creativeQuery = isPmax
    ? `SELECT asset_group.id, asset_group.name, asset_group.status,
         asset_group_asset.field_type, asset_group_asset.status, ${ASSET_FIELDS}
       FROM asset_group_asset
       WHERE campaign.id = ${campaign.id} AND asset_group.status != 'REMOVED' AND asset_group_asset.status != 'REMOVED'
         ${assetGroupId ? `AND asset_group.id = ${assetGroupId}` : ''}
       LIMIT ${limit + 1}`
    : `SELECT ad_group.id, ad_group.name, ad_group.status, ad_group_ad.ad.id, ad_group_ad.ad.name,
         ad_group_ad.ad.type, ad_group_ad.status, ad_group_ad.ad.final_urls,
         ${Object.entries(AD_CREATIVE_FIELDS).flatMap(([type, fields]) => fields.map((field) => `ad_group_ad.ad.${type}.${field}`)).join(', ')}
       FROM ad_group_ad
       WHERE campaign.id = ${campaign.id} AND ad_group.status != 'REMOVED' AND ad_group_ad.status != 'REMOVED'
         ${adGroupId ? `AND ad_group.id = ${adGroupId}` : ''} ${adId ? `AND ad_group_ad.ad.id = ${adId}` : ''}
       LIMIT ${limit + 1}`;

  const [creativeRows, campaignAssetRows] = await Promise.all([
    runGaql(context, creativeQuery),
    runGaql(context, campaignAssetsQuery),
  ]);

  const ads = isPmax ? [] : creativeRows.map((row) => {
    const ad = row.adGroupAd?.ad;
    return {
      adGroupId: cleanId(row.adGroup?.id), adGroupName: row.adGroup?.name, adGroupStatus: row.adGroup?.status,
      adId: cleanId(ad?.id), adName: ad?.name, adType: ad?.type, status: row.adGroupAd?.status,
      finalUrls: ad?.finalUrls,
      creative: ad?.responsiveSearchAd ?? ad?.appAd ?? ad?.responsiveDisplayAd ?? ad?.videoResponsiveAd ?? ad?.videoAd
        ?? ad?.demandGenVideoResponsiveAd ?? ad?.demandGenMultiAssetAd ?? ad?.demandGenCarouselAd ?? ad?.demandGenProductAd ?? null,
    };
  });

  // Ads reference images and videos by asset resource name; resolve them so the
  // agent can say what the media actually is (YouTube video, image URL, title).
  const referenced = new Set<string>();
  collectAssetNames(ads.slice(0, limit).map((ad) => ad.creative), referenced);
  const names = [...referenced].slice(0, MAX_REFERENCED_ASSETS);
  let referencedAssets: Array<ReturnType<typeof assetDetails> & { resourceName: string }> = [];
  let referenceNote: string | undefined;
  if (names.length) {
    try {
      const rows = await runGaql(context, `SELECT asset.resource_name, ${ASSET_FIELDS}
        FROM asset WHERE asset.resource_name IN (${names.map(gaqlString).join(', ')})`);
      referencedAssets = rows.map((row) => ({ resourceName: String(row.asset?.resourceName || ''), ...assetDetails(row.asset) }));
    } catch {
      referenceNote = 'The images/videos used by the ads could not be resolved; only their asset resource names are listed in the ads.';
    }
  }

  return {
    scope: {
      campaignId: campaign.id, campaignName: campaign.name, campaignType: campaign.channel,
      campaignSubType: campaign.subType, campaignStatus: campaign.status, adGroupId, assetGroupId, adId,
    },
    campaignAssets: page(campaignAssetRows.map((row) => ({
      fieldType: row.campaignAsset?.fieldType, status: row.campaignAsset?.status, ...assetDetails(row.asset),
    })), limit),
    ...(isPmax ? {
      assetGroupAssets: page(creativeRows.map((row) => ({
        assetGroupId: cleanId(row.assetGroup?.id), assetGroupName: row.assetGroup?.name,
        assetGroupStatus: row.assetGroup?.status, fieldType: row.assetGroupAsset?.fieldType,
        status: row.assetGroupAsset?.status, ...assetDetails(row.asset),
      })), limit),
    } : {
      ads: page(ads, limit),
      referencedAssets,
    }),
    coverage: [
      'Current non-removed configuration, not proof of which assets served.',
      'Campaign assets are campaign-level links, not per-ad assets. Account and ad-group asset links are not included.',
      ...(isPmax ? [] : ['Creative fields are included for responsive search, App, responsive display, video, and Demand Gen (video, image, carousel and product) ads; other ad types include metadata only. referencedAssets identifies the images and videos the ads use.']),
      ...(referenceNote ? [referenceNote] : []),
      ...(referenced.size > MAX_REFERENCED_ASSETS ? [`Only the first ${MAX_REFERENCED_ASSETS} referenced media assets were resolved.`] : []),
    ],
  };
}
