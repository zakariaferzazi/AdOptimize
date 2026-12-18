import { invalidArgument } from '@/lib/mcp/errors';
import { cleanId, gaqlString, runGaql, type GoogleAdsContext } from './gaql';
import { resolveCampaign } from './reporting';

const ASSET_FIELDS = `asset.id, asset.type, asset.name, asset.text_asset.text,
  asset.sitelink_asset.link_text, asset.youtube_video_asset.youtube_video_id`;

const AD_CREATIVE_FIELDS = {
  responsive_search_ad: ['headlines', 'descriptions'],
  app_ad: ['headlines', 'descriptions', 'images', 'youtube_videos', 'html5_media_bundles'],
  responsive_display_ad: [
    'headlines', 'long_headline', 'descriptions', 'business_name', 'marketing_images',
    'square_marketing_images', 'logo_images', 'square_logo_images', 'youtube_videos',
  ],
};

function optionalId(value: unknown, field: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) throw invalidArgument(`${field} must be a numeric ID.`);
  return value;
}

function page<T>(rows: T[], limit: number) {
  return { items: rows.slice(0, limit), hasMore: rows.length > limit };
}

function assetDetails(asset: {
  id?: string;
  type?: string;
  name?: string;
  textAsset?: { text?: string };
  sitelinkAsset?: { linkText?: string };
  youtubeVideoAsset?: { youtubeVideoId?: string };
} | undefined) {
  return {
    assetId: cleanId(asset?.id),
    assetType: asset?.type,
    name: asset?.name,
    text: asset?.textAsset?.text ?? asset?.sitelinkAsset?.linkText,
    youtubeVideoId: asset?.youtubeVideoAsset?.youtubeVideoId,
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
    ORDER BY campaign_asset.resource_name LIMIT ${limit + 1}`;
  const creativeQuery = isPmax
    ? `SELECT asset_group.id, asset_group.name, asset_group.status,
         asset_group_asset.field_type, asset_group_asset.status, ${ASSET_FIELDS}
       FROM asset_group_asset
       WHERE campaign.id = ${campaign.id} AND asset_group.status != 'REMOVED' AND asset_group_asset.status != 'REMOVED'
         ${assetGroupId ? `AND asset_group.id = ${assetGroupId}` : ''}
       ORDER BY asset_group_asset.resource_name LIMIT ${limit + 1}`
    : `SELECT ad_group.id, ad_group.name, ad_group.status, ad_group_ad.ad.id, ad_group_ad.ad.name,
         ad_group_ad.ad.type, ad_group_ad.status,
         ${Object.entries(AD_CREATIVE_FIELDS).flatMap(([type, fields]) => fields.map((field) => `ad_group_ad.ad.${type}.${field}`)).join(', ')}
       FROM ad_group_ad
       WHERE campaign.id = ${campaign.id} AND ad_group.status != 'REMOVED' AND ad_group_ad.status != 'REMOVED'
         ${adGroupId ? `AND ad_group.id = ${adGroupId}` : ''} ${adId ? `AND ad_group_ad.ad.id = ${adId}` : ''}
       ORDER BY ad_group_ad.resource_name LIMIT ${limit + 1}`;

  const [creativeRows, campaignAssetRows] = await Promise.all([
    runGaql(context, creativeQuery),
    runGaql(context, campaignAssetsQuery),
  ]);
  return {
    scope: { campaignId: campaign.id, campaignName: campaign.name, channel: campaign.channel, adGroupId, assetGroupId, adId },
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
      ads: page(creativeRows.map((row) => {
        const ad = row.adGroupAd?.ad;
        return {
          adGroupId: cleanId(row.adGroup?.id), adGroupName: row.adGroup?.name, adGroupStatus: row.adGroup?.status,
          adId: cleanId(ad?.id), adName: ad?.name, adType: ad?.type, status: row.adGroupAd?.status,
          creative: ad?.responsiveSearchAd ?? ad?.appAd ?? ad?.responsiveDisplayAd ?? null,
        };
      }), limit),
    }),
    coverage: [
      'Current non-removed configuration, not proof of which assets served.',
      'Campaign assets are campaign-level links, not per-ad assets. Account and ad-group asset links are not included.',
      ...(isPmax ? [] : ['Inline creative fields are included for responsive search, App, and responsive display ads. Other ad types include metadata only.']),
    ],
  };
}
