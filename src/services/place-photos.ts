/**
 * One photo list for every location dossier, merged from lawful public sources.
 *
 * Each entry keeps its own source, creator, licence, capture date and distance,
 * and says whether the camera was close to the location or only nearby. The UI
 * must never present a nearby street frame as an exact photo of a building.
 */
import { haversineMeters } from '../domain/geo';
import {
  fetchKartaviewPhotos,
  KARTAVIEW_RADIUS_METRES,
  type KartaViewPhoto,
} from './kartaview';
import {
  COMMONS_RADIUS_METRES,
  fetchCommonsPhotos,
  type CommonsPhoto,
} from './commons';

export type PhotoSourceId = 'kartaview' | 'wikimedia_commons';
export type PhotoMatch = 'close' | 'nearby';

/** Within this distance a geotagged image is treated as a close match, not exact. */
export const CLOSE_MATCH_METRES = 30;

export const SOURCE_LABELS: Record<PhotoSourceId, string> = {
  kartaview: 'KartaView street-level',
  wikimedia_commons: 'Wikimedia Commons',
};

export const SOURCE_RADII: Record<PhotoSourceId, number> = {
  kartaview: KARTAVIEW_RADIUS_METRES,
  wikimedia_commons: COMMONS_RADIUS_METRES,
};

export interface PlacePhoto {
  id: string;
  source: PhotoSourceId;
  sourceLabel: string;
  kind: 'street_level' | 'place_photo';
  pageUrl: string;
  imageUrl: string;
  coordinates: [number, number] | null;
  /** ISO date (YYYY-MM-DD) when known, else null. */
  capturedAt: string | null;
  creator: string | null;
  license: string;
  licenseUrl: string | null;
  distanceMeters: number | null;
  match: PhotoMatch;
}

export interface SourceOutcome {
  id: PhotoSourceId;
  label: string;
  radiusMeters: number;
  status: 'ok' | 'empty' | 'error';
  count: number;
  error: string | null;
}

export interface PhotoSearchOutcome {
  photos: PlacePhoto[];
  sources: SourceOutcome[];
}

function isoDate(millis: number | null): string | null {
  if (!millis || !Number.isFinite(millis)) return null;
  return new Date(millis).toISOString().slice(0, 10);
}

export function matchLevel(distanceMeters: number | null): PhotoMatch {
  return distanceMeters !== null && distanceMeters <= CLOSE_MATCH_METRES ? 'close' : 'nearby';
}

export function fromKartaview(photo: KartaViewPhoto): PlacePhoto {
  const distance = Math.round(photo.distanceMeters * 10) / 10;
  return {
    id: `kartaview:${photo.id}`,
    source: 'kartaview',
    sourceLabel: SOURCE_LABELS.kartaview,
    kind: 'street_level',
    pageUrl: `https://kartaview.org/photo/${photo.id}`,
    imageUrl: photo.thumbUrl,
    coordinates: photo.coordinates,
    capturedAt: isoDate(photo.capturedAt),
    creator: photo.creator,
    license: 'CC BY-SA',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    distanceMeters: distance,
    match: matchLevel(distance),
  };
}

export function fromCommons(photo: CommonsPhoto): PlacePhoto {
  const distance = photo.distanceMeters === null ? null : Math.round(photo.distanceMeters * 10) / 10;
  return {
    id: photo.id,
    source: 'wikimedia_commons',
    sourceLabel: SOURCE_LABELS.wikimedia_commons,
    kind: 'place_photo',
    pageUrl: photo.pageUrl,
    imageUrl: photo.imageUrl,
    coordinates: photo.coordinates,
    capturedAt: photo.capturedAt,
    creator: photo.creator,
    license: photo.license ?? 'Licence shown on the file page',
    licenseUrl: photo.licenseUrl,
    distanceMeters: distance,
    match: matchLevel(distance),
  };
}

/**
 * Order for the photo card: close matches first, then nearest, and a dated
 * place photograph wins a tie over an undated one. Source order is not ranked.
 */
export function rankPhotos(photos: PlacePhoto[]): PlacePhoto[] {
  return [...photos].sort((a, b) => {
    if (a.match !== b.match) return a.match === 'close' ? -1 : 1;
    const da = a.distanceMeters ?? Infinity;
    const db = b.distanceMeters ?? Infinity;
    if (da !== db) return da - db;
    if (a.kind !== b.kind) return a.kind === 'place_photo' ? -1 : 1;
    if (a.capturedAt && b.capturedAt && a.capturedAt !== b.capturedAt) {
      return a.capturedAt < b.capturedAt ? 1 : -1;
    }
    return 0;
  });
}

export interface PhotoSourceDeps {
  kartaview?: (center: [number, number], signal?: AbortSignal) => Promise<KartaViewPhoto[]>;
  commons?: (center: [number, number], options?: { signal?: AbortSignal }) => Promise<CommonsPhoto[]>;
}

/**
 * Query every source at once. One provider failing must not hide another
 * provider's photos; the outcome reports each source's own status.
 */
export async function fetchPlacePhotos(
  center: [number, number],
  options: { signal?: AbortSignal; deps?: PhotoSourceDeps } = {},
): Promise<PhotoSearchOutcome> {
  const kartaview = options.deps?.kartaview ?? fetchKartaviewPhotos;
  const commons = options.deps?.commons ?? ((point, opts) => fetchCommonsPhotos(point, opts));
  const [kv, wc] = await Promise.allSettled([
    kartaview(center, options.signal),
    commons(center, { signal: options.signal }),
  ]);

  // A caller that aborted the request does not want partial results.
  if (options.signal?.aborted) throw new Error('Photo search was cancelled.');

  const sources: SourceOutcome[] = [];
  const photos: PlacePhoto[] = [];

  if (kv.status === 'fulfilled') {
    const mapped = kv.value.map(fromKartaview);
    photos.push(...mapped);
    sources.push({
      id: 'kartaview',
      label: SOURCE_LABELS.kartaview,
      radiusMeters: KARTAVIEW_RADIUS_METRES,
      status: mapped.length ? 'ok' : 'empty',
      count: mapped.length,
      error: null,
    });
  } else {
    sources.push({
      id: 'kartaview',
      label: SOURCE_LABELS.kartaview,
      radiusMeters: KARTAVIEW_RADIUS_METRES,
      status: 'error',
      count: 0,
      error: (kv.reason as Error)?.message ?? 'KartaView request failed.',
    });
  }

  if (wc.status === 'fulfilled') {
    const mapped = wc.value.map(fromCommons).filter((photo) => photo.imageUrl);
    photos.push(...mapped);
    sources.push({
      id: 'wikimedia_commons',
      label: SOURCE_LABELS.wikimedia_commons,
      radiusMeters: COMMONS_RADIUS_METRES,
      status: mapped.length ? 'ok' : 'empty',
      count: mapped.length,
      error: null,
    });
  } else {
    sources.push({
      id: 'wikimedia_commons',
      label: SOURCE_LABELS.wikimedia_commons,
      radiusMeters: COMMONS_RADIUS_METRES,
      status: 'error',
      count: 0,
      error: (wc.reason as Error)?.message ?? 'Wikimedia Commons request failed.',
    });
  }

  return { photos: rankPhotos(photos), sources };
}

/** Distance helper for a photo's own coordinates, exposed for tests and audits. */
export function photoDistance(center: [number, number], coordinates: [number, number] | null): number | null {
  return coordinates ? haversineMeters(center, coordinates) : null;
}
