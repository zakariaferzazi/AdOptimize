import { invalidArgument } from '@/lib/mcp/errors';
import { cleanId, fetchWithTimeout, runGaql, type GoogleAdsContext } from './gaql';

/**
 * Inputs for Demand Gen video campaigns: YouTube videos, logo images and
 * campaign languages. Everything here is read-only; nothing is created until
 * the approved proposal runs.
 */

export const DEMAND_GEN_CHANNELS = [
  'YOUTUBE_IN_STREAM',
  'YOUTUBE_IN_FEED',
  'YOUTUBE_SHORTS',
  'DISCOVER',
  'GMAIL',
  'DISPLAY',
  'MAPS',
] as const;

export const DEFAULT_DEMAND_GEN_CHANNELS = ['YOUTUBE_IN_STREAM', 'YOUTUBE_IN_FEED', 'YOUTUBE_SHORTS'];

export const DEMAND_GEN_CHANNEL_FIELDS = {
  YOUTUBE_IN_STREAM: 'youtubeInStream',
  YOUTUBE_IN_FEED: 'youtubeInFeed',
  YOUTUBE_SHORTS: 'youtubeShorts',
  DISCOVER: 'discover',
  GMAIL: 'gmail',
  DISPLAY: 'display',
  MAPS: 'maps',
} satisfies Record<(typeof DEMAND_GEN_CHANNELS)[number], string>;

/** Ad group channel controls: every channel → ALL_CHANNELS, otherwise explicit flags. */
export function demandGenChannelControls(channels: string[]): Record<string, unknown> {
  if (DEMAND_GEN_CHANNELS.every((channel) => channels.includes(channel))) return { channelStrategy: 'ALL_CHANNELS' };
  return {
    selectedChannels: Object.fromEntries(DEMAND_GEN_CHANNELS.map((channel) => [DEMAND_GEN_CHANNEL_FIELDS[channel], channels.includes(channel)])),
  };
}

export function parseYouTubeVideoId(input: string): string | undefined {
  const value = input.trim();
  if (/^[\w-]{11}$/.test(value)) return value;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return undefined;
  }
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  let id: string | null | undefined;
  if (host === 'youtu.be') id = url.pathname.split('/')[1];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    id = url.searchParams.get('v') || /^\/(?:shorts|embed|live|v)\/([\w-]{11})/.exec(url.pathname)?.[1];
  }
  return id && /^[\w-]{11}$/.test(id) ? id : undefined;
}

/** Confirms the video exists and is embeddable via YouTube oEmbed. Returns its title when known. */
export async function checkYouTubeVideo(videoId: string): Promise<{ title?: string; warning?: string }> {
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  let response: Response;
  try {
    response = await fetchWithTimeout(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(watchUrl)}`, {}, 8_000);
  } catch {
    return { warning: 'The YouTube video could not be checked right now; Google Ads will validate it when the change is applied.' };
  }
  if (response.status === 404 || response.status === 400) {
    throw invalidArgument(`YouTube video ${videoId} was not found or is private. Demand Gen video ads need a public or unlisted video.`);
  }
  if (response.status === 401 || response.status === 403) {
    return { warning: 'The YouTube video does not allow embedding. Google Ads may still accept it, but check its visibility and embedding settings.' };
  }
  if (!response.ok) return { warning: 'The YouTube video could not be checked right now; Google Ads will validate it when the change is applied.' };
  try {
    const data = (await response.json()) as { title?: string };
    return { title: typeof data.title === 'string' ? data.title : undefined };
  } catch {
    return {};
  }
}

export interface ImageInfo {
  format: 'PNG' | 'JPEG' | 'GIF';
  width: number;
  height: number;
}

export function readImageInfo(bytes: Uint8Array): ImageInfo | undefined {
  const at = (index: number) => bytes[index] ?? 0;
  if (bytes.length > 24 && at(0) === 0x89 && at(1) === 0x50 && at(2) === 0x4e && at(3) === 0x47) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return { format: 'PNG', width: view.getUint32(16), height: view.getUint32(20) };
  }
  if (bytes.length > 10 && at(0) === 0x47 && at(1) === 0x49 && at(2) === 0x46) {
    return { format: 'GIF', width: at(6) | (at(7) << 8), height: at(8) | (at(9) << 8) };
  }
  if (at(0) === 0xff && at(1) === 0xd8) {
    let offset = 2;
    while (offset + 9 < bytes.length) {
      if (at(offset) !== 0xff) {
        offset += 1;
        continue;
      }
      const marker = at(offset + 1);
      const length = (at(offset + 2) << 8) | at(offset + 3);
      // Start-of-frame markers carry the dimensions; C4, C8 and CC are not frames.
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { format: 'JPEG', height: (at(offset + 5) << 8) | at(offset + 6), width: (at(offset + 7) << 8) | at(offset + 8) };
      }
      offset += 2 + length;
    }
  }
  return undefined;
}

const MAX_LOGO_BYTES = 1_500_000;

function checkLogoDimensions(width: number, height: number, label: string) {
  if (!width || !height || Math.abs(width / height - 1) > 0.01) {
    throw invalidArgument(`${label} is ${width}×${height}. Demand Gen logos must be square (1:1).`);
  }
  if (width < 128) throw invalidArgument(`${label} is ${width}×${height}. Demand Gen logos must be at least 128×128 pixels.`);
}

/** Download and check a logo image; returns base64 data for an image asset. */
export async function downloadLogoImage(url: string): Promise<{ data: string; info: ImageInfo }> {
  if (!/^https:\/\/[^\s]+$/i.test(url)) throw invalidArgument('logoImageUrl must be a public https:// image URL.');
  let response: Response;
  try {
    response = await fetchWithTimeout(url, {}, 10_000);
  } catch {
    throw invalidArgument(`The logo image at ${url} could not be downloaded. Use a public PNG or JPG URL.`);
  }
  if (!response.ok) throw invalidArgument(`The logo image URL returned HTTP ${response.status}. Use a public PNG or JPG URL.`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength > MAX_LOGO_BYTES) {
    throw invalidArgument(`The logo image is ${(bytes.byteLength / 1_000_000).toFixed(1)} MB; use one under 1.5 MB.`);
  }
  const info = readImageInfo(bytes);
  if (!info) throw invalidArgument('The logo must be a PNG, JPG or GIF image.');
  checkLogoDimensions(info.width, info.height, 'The logo image');
  return { data: Buffer.from(bytes).toString('base64'), info };
}

export type LogoChoice =
  | { kind: 'existing'; assetId: string; resourceName: string; label: string }
  | { kind: 'upload'; data: string; sourceUrl: string; label: string };

interface ImageAssetRow {
  id: string;
  name: string;
  resourceName: string;
  width: number;
  height: number;
}

async function listImageAssets(context: GoogleAdsContext, assetId?: string): Promise<ImageAssetRow[]> {
  const rows = await runGaql(
    context,
    `SELECT asset.id, asset.name, asset.resource_name, asset.type,
            asset.image_asset.full_size.width_pixels, asset.image_asset.full_size.height_pixels
     FROM asset
     WHERE asset.type = 'IMAGE'${assetId ? ` AND asset.id = ${assetId}` : ''}
     LIMIT 500`,
    { cacheTtlMs: assetId ? 0 : 60_000 }
  );
  return rows.map((row) => {
    const asset = row.asset || {};
    const size = asset.imageAsset?.fullSize || {};
    return {
      id: cleanId(asset.id),
      name: String(asset.name || ''),
      resourceName: String(asset.resourceName || ''),
      width: Number(size.widthPixels || 0),
      height: Number(size.heightPixels || 0),
    };
  });
}

/**
 * Picks the logo for a Demand Gen ad: an explicit image asset, an image URL
 * to upload, or an existing square image asset named like a logo.
 */
export async function resolveDemandGenLogo(
  context: GoogleAdsContext,
  input: { logoAssetId?: unknown; logoImageUrl?: unknown }
): Promise<LogoChoice> {
  if (input.logoAssetId !== undefined) {
    const id = cleanId(input.logoAssetId);
    if (!id) throw invalidArgument('logoAssetId must be a numeric image asset ID.');
    const [asset] = await listImageAssets(context, id);
    if (!asset) throw invalidArgument(`Image asset ${id} was not found in this account.`);
    checkLogoDimensions(asset.width, asset.height, `Image asset "${asset.name || id}"`);
    return { kind: 'existing', assetId: id, resourceName: asset.resourceName, label: `${asset.name || 'Image asset'} (asset ${id})` };
  }

  if (typeof input.logoImageUrl === 'string' && input.logoImageUrl.trim()) {
    const url = input.logoImageUrl.trim();
    const { data, info } = await downloadLogoImage(url);
    return { kind: 'upload', data, sourceUrl: url, label: `${url} (${info.width}×${info.height} ${info.format})` };
  }

  const candidates = (await listImageAssets(context))
    .filter((asset) => /logo/i.test(asset.name) && asset.width >= 128 && Math.abs(asset.width / (asset.height || 1) - 1) <= 0.01)
    .sort((left, right) => right.width - left.width);
  if (candidates[0]) {
    const asset = candidates[0];
    return { kind: 'existing', assetId: asset.id, resourceName: asset.resourceName, label: `${asset.name} (asset ${asset.id}, from this account)` };
  }
  throw invalidArgument(
    'Demand Gen video ads need a square logo (at least 128×128) and this account has no logo image asset. Ask the user for a public https URL of their square logo (PNG or JPG) and pass it as logoImageUrl.'
  );
}

export interface LanguageTarget {
  id: string;
  code: string;
  name: string;
  resourceName: string;
}

/** Resolve language names or codes ("English", "en", "fr") to targetable language constants. */
export async function resolveLanguages(context: GoogleAdsContext, inputs: string[]): Promise<LanguageTarget[]> {
  const rows = await runGaql(
    context,
    `SELECT language_constant.id, language_constant.code, language_constant.name, language_constant.targetable
     FROM language_constant`,
    { cacheTtlMs: 60 * 60_000 }
  );
  const languages = rows
    .map((row) => row.languageConstant || {})
    .filter((language) => language.targetable !== false)
    .map((language) => ({
      id: cleanId(language.id),
      code: String(language.code || ''),
      name: String(language.name || ''),
      resourceName: `languageConstants/${cleanId(language.id)}`,
    }));
  const normalize = (value: string) => value.trim().toLowerCase().replace(/-/g, '_');
  const resolved = new Map<string, LanguageTarget>();
  for (const input of inputs) {
    const needle = normalize(input);
    const match = languages.find((language) => normalize(language.code) === needle || normalize(language.name) === needle || language.id === needle);
    if (!match) throw invalidArgument(`"${input}" is not a targetable Google Ads language. Use a language name such as English or a code such as en.`);
    resolved.set(match.id, match);
  }
  return [...resolved.values()];
}
