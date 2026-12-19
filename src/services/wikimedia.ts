/**
 * Wikimedia Commons geotagged photographs near a coordinate.
 *
 * Uses the public MediaWiki API (no key). Only files with a stated licence are
 * returned: an image whose reuse terms are unknown is not shown. The geotag is
 * a record of where the photographer stood, not proof that the photo shows a
 * particular building, so the caller keeps the distance and labels it nearby.
 */
import { haversineMeters } from '../domain/geo';

const ENDPOINT = 'https://commons.wikimedia.org/w/api.php';
export const COMMONS_RADIUS_METRES = 120;
export const COMMONS_LIMIT = 12;
const THUMB_WIDTH = 800;
export const COMMONS_PAGE_BASE = 'https://commons.wikimedia.org/wiki/';

const cache = new Map<string, CommonsPhotoResult>();

export interface CommonsPhoto {
  id: string;
  title: string;
  coordinates: [number, number];
  capturedAt: number | null;
  author: string | null;
  license: string;
  licenseUrl: string | null;
  /** Display-sized thumbnail when Wikimedia supplies one, else the original. */
  imageUrl: string;
  fullUrl: string | null;
  /** File description page, which carries the full attribution history. */
  pageUrl: string;
  distanceMeters: number;
  description: string | null;
}

export interface CommonsPhotoResult {
  photos: CommonsPhoto[];
  /** Files inside the radius that were skipped because they state no licence. */
  skippedNoLicense: number;
}

interface ExtMetadataValue {
  value?: string;
}

interface ImageInfo {
  url?: string;
  descriptionurl?: string;
  thumburl?: string;
  mime?: string;
  extmetadata?: Record<string, ExtMetadataValue>;
}

interface CommonsPage {
  pageid?: number;
  title?: string;
  coordinates?: { lat?: number; lon?: number }[];
  imageinfo?: ImageInfo[];
}

interface CommonsResponse {
  query?: { pages?: Record<string, CommonsPage> };
  error?: { code?: string; info?: string };
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

/** Extmetadata values are HTML fragments. Keep the text, drop the markup. */
export function cleanMetadata(value: string | undefined | null): string | null {
  if (!value) return null;
  const text = value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity: string) => {
      const lower = entity.toLowerCase();
      if (ENTITIES[lower]) return ENTITIES[lower];
      if (lower.startsWith('#x')) return String.fromCodePoint(parseInt(lower.slice(2), 16));
      if (lower.startsWith('#')) return String.fromCodePoint(parseInt(lower.slice(1), 10));
      return match;
    })
    .replace(/\s+/g, ' ')
    .trim();
  return text || null;
}

export function parseCommonsDate(value: string | null): number | null {
  if (!value) return null;
  const cleaned = value.replace(/^Taken on\s+/i, '').replace(/^Taken\s+/i, '').trim();
  if (!cleaned) return null;
  const direct = Date.parse(cleaned);
  if (Number.isFinite(direct)) return direct;
  const iso = /(\d{4})-(\d{2})-(\d{2})/.exec(cleaned);
  if (iso) {
    const parsed = Date.parse(`${iso[1]}-${iso[2]}-${iso[3]}T00:00:00Z`);
    if (Number.isFinite(parsed)) return parsed;
  }
  const words = /(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/.exec(cleaned);
  if (words) {
    const parsed = Date.parse(`${words[2]} ${words[1]}, ${words[3]} UTC`);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

/** Exposed so the request shape can be asserted without a network call. */
export function commonsSearchUrl(center: [number, number]): string {
  const params = new URLSearchParams({
    action: 'query',
    generator: 'geosearch',
    ggscoord: `${center[1]}|${center[0]}`,
    ggsradius: String(COMMONS_RADIUS_METRES),
    ggslimit: String(COMMONS_LIMIT),
    ggsnamespace: '6',
    prop: 'coordinates|imageinfo',
    iiprop: 'url|extmetadata|size|mime',
    iiurlwidth: String(THUMB_WIDTH),
    format: 'json',
    origin: '*',
  });
  return `${ENDPOINT}?${params.toString()}`;
}

const ALLOWED_MIME = /^image\/(jpeg|png|webp|gif)$/i;

export function parseCommonsResponse(
  payload: CommonsResponse,
  center: [number, number],
): CommonsPhotoResult {
  const pages = Object.values(payload.query?.pages ?? {});
  const photos: CommonsPhoto[] = [];
  let skippedNoLicense = 0;

  for (const page of pages) {
    const info = page.imageinfo?.[0];
    const point = page.coordinates?.[0];
    if (!info || !point || !page.title) continue;
    if (typeof point.lat !== 'number' || typeof point.lon !== 'number') continue;
    if (!Number.isFinite(point.lat) || !Number.isFinite(point.lon)) continue;
    if (info.mime && !ALLOWED_MIME.test(info.mime)) continue;
    const imageUrl = info.thumburl || info.url;
    const pageUrl = info.descriptionurl;
    if (!imageUrl || !pageUrl) continue;

    const meta = info.extmetadata ?? {};
    const license = cleanMetadata(meta.LicenseShortName?.value);
    if (!license) {
      // Unknown reuse terms: count it for the audit, do not show it.
      skippedNoLicense += 1;
      continue;
    }
    const author = cleanMetadata(meta.Artist?.value);
    const coordinates: [number, number] = [point.lon, point.lat];
    photos.push({
      id: String(page.pageid ?? page.title),
      title: page.title.replace(/^File:/i, ''),
      coordinates,
      capturedAt: parseCommonsDate(cleanMetadata(meta.DateTimeOriginal?.value)),
      author,
      license,
      licenseUrl: cleanMetadata(meta.LicenseUrl?.value),
      imageUrl,
      fullUrl: info.url ?? null,
      pageUrl,
      distanceMeters: haversineMeters(center, coordinates),
      description: cleanMetadata(meta.ImageDescription?.value),
    });
  }

  photos.sort((a, b) => a.distanceMeters - b.distanceMeters);
  return { photos: photos.slice(0, COMMONS_LIMIT), skippedNoLicense };
}

export async function fetchCommonsPhotos(
  center: [number, number],
  signal?: AbortSignal,
): Promise<CommonsPhotoResult> {
  const key = `${center[0].toFixed(4)},${center[1].toFixed(4)}`;
  const held = cache.get(key);
  if (held) return held;
  const response = await fetch(commonsSearchUrl(center), {
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!response.ok) throw new Error(`Wikimedia Commons returned HTTP ${response.status}`);
  const payload = (await response.json()) as CommonsResponse;
  if (payload.error) {
    throw new Error(payload.error.info ?? 'Wikimedia Commons returned an error');
  }
  const result = parseCommonsResponse(payload, center);
  cache.set(key, result);
  if (cache.size > 200) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  return result;
}
