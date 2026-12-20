/**
 * Wikimedia Commons geotagged photographs.
 *
 * The Commons API is public and needs no key. Files are tagged by their
 * uploaders with coordinates, a licence and usually a capture date, so a photo
 * can be attributed and shown with its real provenance. A geotag says where the
 * camera was, not what is in the frame, so callers still describe the distance
 * and let the reader judge whether the photo shows the place itself.
 */
import { haversineMeters } from '../domain/geo';

const ENDPOINT = 'https://commons.wikimedia.org/w/api.php';
export const COMMONS_RADIUS_METRES = 120;
const LIMIT = 12;

const cache = new Map<string, CommonsPhoto[]>();

function cacheKey(center: [number, number]): string {
  return `${center[0].toFixed(4)},${center[1].toFixed(4)}`;
}

export interface CommonsPhoto {
  id: string;
  pageTitle: string;
  pageUrl: string;
  imageUrl: string;
  coordinates: [number, number] | null;
  distanceMeters: number | null;
  capturedAt: string | null;
  creator: string | null;
  license: string | null;
  licenseUrl: string | null;
  description: string | null;
}

interface CommonsImageInfo {
  thumburl?: string;
  url?: string;
  descriptionurl?: string;
  mime?: string;
  extmetadata?: Record<string, { value?: string | number } | undefined>;
}

interface CommonsPage {
  pageid?: number;
  title?: string;
  index?: number;
  coordinates?: { lat?: number; lon?: number }[];
  imageinfo?: CommonsImageInfo[];
}

interface CommonsResponse {
  query?: { pages?: Record<string, CommonsPage> };
}

const ACCEPTED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

/** Strips wiki/HTML markup from a metadata value and collapses whitespace. */
export function plainText(value: string | number | undefined, maxLength = 160): string | null {
  if (value === undefined || value === null) return null;
  const text = String(value)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return null;
  return text.length > maxLength ? `${text.slice(0, maxLength - 1).trimEnd()}…` : text;
}

/** Commons dates arrive as free text; keep the leading calendar date only. */
export function commonsDate(value: string | number | undefined): string | null {
  const text = plainText(value, 60);
  if (!text) return null;
  const match = /(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (match) return `${match[1]}-${match[2]}-${match[3]}`;
  const colloquial = /(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/.exec(text);
  if (colloquial) {
    const parsed = Date.parse(`${colloquial[2]} ${colloquial[1]}, ${colloquial[3]} UTC`);
    if (Number.isFinite(parsed)) return new Date(parsed).toISOString().slice(0, 10);
  }
  const yearOnly = /\b(1[89]\d{2}|20\d{2})\b/.exec(text);
  return yearOnly ? yearOnly[1] : null;
}

export function commonsSearchUrl(center: [number, number]): string {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    origin: '*',
    generator: 'geosearch',
    ggscoord: `${center[1]}|${center[0]}`,
    ggsradius: String(COMMONS_RADIUS_METRES),
    ggslimit: String(LIMIT),
    ggsnamespace: '6',
    prop: 'imageinfo|coordinates',
    colimit: 'max',
    iiprop: 'url|extmetadata|mime',
    iiurlwidth: '640',
    iiextmetadatafilter:
      'Artist|LicenseShortName|LicenseUrl|Credit|DateTimeOriginal|ImageDescription|ObjectName|AttributionRequirement',
  });
  return `${ENDPOINT}?${params.toString()}`;
}

export function parseCommonsResponse(payload: CommonsResponse, center: [number, number]): CommonsPhoto[] {
  const pages = Object.values(payload.query?.pages ?? {});
  const photos: CommonsPhoto[] = [];
  for (const page of pages) {
    const info = page.imageinfo?.[0];
    if (!info) continue;
    const mime = info.mime?.toLowerCase();
    if (mime && !ACCEPTED_MIME.has(mime)) continue;
    if (!info.thumburl && !info.url) continue;
    const meta = info.extmetadata ?? {};
    const point = page.coordinates?.[0];
    const coordinates: [number, number] | null =
      typeof point?.lon === 'number' && typeof point?.lat === 'number' ? [point.lon, point.lat] : null;
    const title = plainText(page.title?.replace(/^File:/i, ''), 120) ?? 'Untitled Commons file';
    photos.push({
      id: `commons:${page.pageid ?? title}`,
      pageTitle: title,
      pageUrl: info.descriptionurl ?? `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title ?? '')}`,
      imageUrl: info.thumburl ?? info.url ?? '',
      coordinates,
      distanceMeters: coordinates ? haversineMeters(center, coordinates) : null,
      capturedAt: commonsDate(meta.DateTimeOriginal?.value),
      creator: plainText(meta.Artist?.value, 80) ?? plainText(meta.Credit?.value, 80),
      license: plainText(meta.LicenseShortName?.value, 60),
      licenseUrl: plainText(meta.LicenseUrl?.value, 200),
      description: plainText(meta.ImageDescription?.value, 160),
    });
  }
  return photos.sort((a, b) => (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity));
}

export async function fetchCommonsPhotos(
  center: [number, number],
  options: { signal?: AbortSignal; fetchImpl?: typeof fetch } = {},
): Promise<CommonsPhoto[]> {
  const key = cacheKey(center);
  const held = cache.get(key);
  if (held) return held;
  const fetchImpl = options.fetchImpl ?? fetch;
  const response = await fetchImpl(commonsSearchUrl(center), {
    headers: { Accept: 'application/json' },
    signal: options.signal,
  });
  if (!response.ok) throw new Error(`Wikimedia Commons returned HTTP ${response.status}`);
  const payload = (await response.json()) as CommonsResponse;
  const result = parseCommonsResponse(payload, center).slice(0, LIMIT);
  cache.set(key, result);
  if (cache.size > 200) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  return result;
}

/** Only for tests: clears the session cache. */
export function resetCommonsCache(): void {
  cache.clear();
}
