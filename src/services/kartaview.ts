/**
 * KartaView (formerly OpenStreetCam) nearby street-level photos.
 *
 * The 1.0 nearby-photos endpoint is public and returns CC BY-SA imagery without
 * an API key. Photos are crowd-sourced, may predate the current streetscape and
 * may show a neighbouring building rather than the exact parcel, so the UI says
 * that rather than presenting one as a realtor listing.
 */
import { haversineMeters } from '../domain/geo';

const ENDPOINT = 'https://api.kartaview.org/1.0/list/nearby-photos/';
const CDN = 'https://cdn.kartaview.org/pr:sharp/';
export const KARTAVIEW_RADIUS_METRES = 100;
export const KARTAVIEW_PAGE_BASE = 'https://kartaview.org/photo/';
export const KARTAVIEW_TERMS_URL = 'https://kartaview.org/terms';
const LIMIT = 12;

// The public endpoint is rate-limited, and readers often reopen the same
// dossier. Keep this session's answers so a revisit is instant and quiet.
const cache = new Map<string, KartaViewPhoto[]>();

function cacheKey(center: [number, number]): string {
  return `${center[0].toFixed(4)},${center[1].toFixed(4)}`;
}

export interface KartaViewPhoto {
  id: string;
  sequenceId: string | null;
  coordinates: [number, number];
  capturedAt: number | null;
  heading: number | null;
  distanceMeters: number;
  /** Public image through KartaView's CDN proxy. */
  thumbUrl: string;
  /** Public KartaView viewer URL for this image. */
  pageUrl: string;
  /** Contributor name from the API, when supplied. */
  author: string | null;
}

interface KartaViewPhotoPayload {
  id?: string;
  sequence_id?: string;
  lat?: string;
  lng?: string;
  heading?: string;
  timestamp?: string;
  shot_date?: string;
  date_added?: string;
  th_name?: string;
  lth_name?: string;
  username?: string;
}

interface KartaViewResponse {
  status?: { apiCode?: number; apiMessage?: string };
  currentPageItems?: KartaViewPhotoPayload[];
}

function base64(value: string): string {
  if (typeof btoa === 'function') return btoa(value);
  return Buffer.from(value, 'utf8').toString('base64');
}

/**
 * The API names storageN.openstreetcam.org hosts, but those hosts no longer
 * resolve publicly. KartaView's own viewer loads each image through
 * `cdn.kartaview.org/pr:sharp/<base64 of the absolute storage URL>`, so the
 * builder emits that form instead.
 */
export function kartaviewImageUrl(path: string | null | undefined): string | null {
  const value = path?.trim().replace(/^\/+/, '');
  if (!value) return null;
  const absolute = /^(storage\d+)\.openstreetcam\.org\/(.+)$/i.exec(value);
  const relative = /^(storage\d+)\/(.+)$/i.exec(value);
  const origin = absolute
    ? `https://${absolute[1].toLowerCase()}.openstreetcam.org/${absolute[2]}`
    : relative
      ? `https://${relative[1].toLowerCase()}.openstreetcam.org/${relative[2]}`
      : null;
  if (!origin) return null;
  return `${CDN}${base64(origin)}`;
}

/** Capture time: shot_date is when the photo was taken; timestamp is upload. */
function capturedAt(photo: KartaViewPhotoPayload): number | null {
  if (photo.shot_date) {
    const shot = photo.shot_date.trim().replace(' ', 'T');
    const zoned = /(?:Z|[+-]\d{2}:?\d{2})$/.test(shot) ? shot : `${shot}Z`;
    const parsed = Date.parse(zoned);
    if (Number.isFinite(parsed)) return parsed;
  }
  const seconds = Number(photo.timestamp);
  if (Number.isFinite(seconds) && seconds > 0) return seconds * 1000;
  const added = photo.date_added ? Date.parse(photo.date_added.replace(' ', 'T')) : NaN;
  return Number.isFinite(added) ? added : null;
}

function finiteNumber(value: string | undefined): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function fetchKartaviewPhotos(
  center: [number, number],
  signal?: AbortSignal,
): Promise<KartaViewPhoto[]> {
  const key = cacheKey(center);
  const held = cache.get(key);
  if (held) return held;
  const body = new URLSearchParams({
    lat: String(center[1]),
    lng: String(center[0]),
    radius: String(KARTAVIEW_RADIUS_METRES),
    ipp: String(LIMIT),
  });
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
    signal,
  });
  if (!response.ok) throw new Error(`KartaView returned HTTP ${response.status}`);
  const payload = (await response.json()) as KartaViewResponse;
  if (payload.status?.apiCode !== 600) {
    throw new Error(payload.status?.apiMessage ?? 'KartaView returned an unexpected payload');
  }
  if (!Array.isArray(payload.currentPageItems)) {
    throw new Error('KartaView returned an unexpected payload');
  }

  const parsed = payload.currentPageItems
    .map((photo): KartaViewPhoto | null => {
      const lat = finiteNumber(photo.lat);
      const lng = finiteNumber(photo.lng);
      const thumbUrl = kartaviewImageUrl(photo.lth_name ?? photo.th_name);
      if (!photo.id || lat === null || lng === null || !thumbUrl) return null;
      const coordinates: [number, number] = [lng, lat];
      const id = String(photo.id);
      return {
        id,
        sequenceId: photo.sequence_id ? String(photo.sequence_id) : null,
        coordinates,
        capturedAt: capturedAt(photo),
        heading: finiteNumber(photo.heading),
        distanceMeters: haversineMeters(center, coordinates),
        thumbUrl,
        pageUrl: `${KARTAVIEW_PAGE_BASE}${encodeURIComponent(id)}`,
        author: photo.username?.trim() || null,
      };
    })
    .filter((photo): photo is KartaViewPhoto => Boolean(photo))
    .sort((a, b) => a.distanceMeters - b.distanceMeters);

  // The API returns several consecutive frames from the same drive. Keep one
  // frame per sequence first so Next/Prev shows different visits, not a
  // slightly shifted copy of the same view.
  const seenSequences = new Set<string>();
  const firstPerSequence: KartaViewPhoto[] = [];
  const remaining: KartaViewPhoto[] = [];
  for (const photo of parsed) {
    const sequence = photo.sequenceId ?? photo.id;
    if (seenSequences.has(sequence)) {
      remaining.push(photo);
    } else {
      seenSequences.add(sequence);
      firstPerSequence.push(photo);
    }
  }
  const result = [...firstPerSequence, ...remaining].slice(0, LIMIT);
  cache.set(key, result);
  if (cache.size > 200) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  return result;
}
