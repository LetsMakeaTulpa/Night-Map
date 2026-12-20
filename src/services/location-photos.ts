/**
 * One photo list for every location dossier, built from lawful public sources.
 *
 * Every image keeps its source, creator, licence, capture date, coordinates,
 * distance from the selected point and whether its geotag is at the point or
 * merely nearby. No image is ever described as an exact photograph of a place:
 * a geotag records where the camera was, not what the frame shows.
 */
import { fetchKartaviewPhotos, KARTAVIEW_TERMS_URL, type KartaViewPhoto } from './kartaview';
import { fetchCommonsPhotos, type CommonsPhoto } from './wikimedia';

export type PhotoSourceId = 'kartaview' | 'wikimedia_commons';

/** At or inside this distance an image is called geotag-proximate, not exact. */
export const PHOTO_AT_COORDINATES_METRES = 25;
const MAX_PHOTOS = 24;

export type PhotoMatch = 'at_coordinates' | 'nearby';

export interface LocationPhoto {
  id: string;
  source: PhotoSourceId;
  sourceName: string;
  coordinates: [number, number];
  distanceMeters: number;
  capturedAt: number | null;
  imageUrl: string;
  fullUrl: string | null;
  pageUrl: string;
  author: string | null;
  license: string | null;
  licenseUrl: string | null;
  attribution: string;
  heading: number | null;
  match: PhotoMatch;
  matchNote: string;
  missingAttribution: boolean;
  missingLicense: boolean;
}

export interface PhotoSourceStatus {
  source: PhotoSourceId;
  name: string;
  status: 'ok' | 'empty' | 'error';
  count: number;
  error: string | null;
}

export interface LocationPhotoResult {
  photos: LocationPhoto[];
  sources: PhotoSourceStatus[];
}

export function classifyPhotoMatch(distanceMeters: number): { match: PhotoMatch; matchNote: string } {
  return distanceMeters <= PHOTO_AT_COORDINATES_METRES
    ? {
        match: 'at_coordinates',
        matchNote: `Geotag within ${PHOTO_AT_COORDINATES_METRES} m of this point. This is a location match, not confirmation that the photo shows this exact place.`,
      }
    : {
        match: 'nearby',
        matchNote: 'Geotag is nearby, not at this point. The photo may show a neighbouring frontage.',
      };
}

export function photoAttribution(sourceName: string, author: string | null, license: string | null): string {
  const who = author ? `© ${author}` : `© Unknown author (${sourceName})`;
  const terms = license ? license : 'licence not stated';
  return `${who} · ${terms} · ${sourceName}`;
}

export function normalizeKartaviewPhoto(photo: KartaViewPhoto): LocationPhoto {
  const match = classifyPhotoMatch(photo.distanceMeters);
  return {
    id: `kartaview:${photo.id}`,
    source: 'kartaview',
    sourceName: 'KartaView',
    coordinates: photo.coordinates,
    distanceMeters: photo.distanceMeters,
    capturedAt: photo.capturedAt,
    imageUrl: photo.thumbUrl,
    fullUrl: null,
    pageUrl: photo.pageUrl,
    author: photo.author,
    license: 'CC BY-SA',
    licenseUrl: KARTAVIEW_TERMS_URL,
    attribution: photoAttribution('KartaView', photo.author, 'CC BY-SA'),
    heading: photo.heading,
    ...match,
    missingAttribution: !photo.author,
    missingLicense: false,
  };
}

export function normalizeCommonsPhoto(photo: CommonsPhoto): LocationPhoto {
  const match = classifyPhotoMatch(photo.distanceMeters);
  return {
    id: `wikimedia:${photo.id}`,
    source: 'wikimedia_commons',
    sourceName: 'Wikimedia Commons',
    coordinates: photo.coordinates,
    distanceMeters: photo.distanceMeters,
    capturedAt: photo.capturedAt,
    imageUrl: photo.imageUrl,
    fullUrl: photo.fullUrl,
    pageUrl: photo.pageUrl,
    author: photo.author,
    license: photo.license,
    licenseUrl: photo.licenseUrl,
    attribution: photoAttribution('Wikimedia Commons', photo.author, photo.license),
    heading: null,
    ...match,
    missingAttribution: !photo.author,
    missingLicense: !photo.license,
  };
}

export interface LocationPhotoOptions {
  signal?: AbortSignal;
  fetchKartaview?: (center: [number, number], signal?: AbortSignal) => Promise<KartaViewPhoto[]>;
  fetchCommons?: (center: [number, number], signal?: AbortSignal) => Promise<{
    photos: CommonsPhoto[];
    skippedNoLicense: number;
  }>;
}

/**
 * Fetch both sources in parallel. One failing source never hides the other:
 * the result reports each source's own status so the dossier can say what
 * could not be checked.
 */
export async function fetchLocationPhotos(
  center: [number, number],
  options: LocationPhotoOptions = {},
): Promise<LocationPhotoResult> {
  const { signal } = options;
  const kartaview = options.fetchKartaview ?? fetchKartaviewPhotos;
  const commons = options.fetchCommons ?? fetchCommonsPhotos;

  const [kvResult, wmResult] = await Promise.allSettled([
    kartaview(center, signal),
    commons(center, signal),
  ]);

  const photos: LocationPhoto[] = [];
  const sources: PhotoSourceStatus[] = [];

  if (kvResult.status === 'fulfilled') {
    const mapped = kvResult.value.map(normalizeKartaviewPhoto);
    photos.push(...mapped);
    sources.push({
      source: 'kartaview',
      name: 'KartaView',
      status: mapped.length ? 'ok' : 'empty',
      count: mapped.length,
      error: null,
    });
  } else {
    sources.push({
      source: 'kartaview',
      name: 'KartaView',
      status: 'error',
      count: 0,
      error: (kvResult.reason as Error)?.message ?? 'KartaView could not be reached',
    });
  }

  if (wmResult.status === 'fulfilled') {
    const mapped = wmResult.value.photos.map(normalizeCommonsPhoto);
    photos.push(...mapped);
    sources.push({
      source: 'wikimedia_commons',
      name: 'Wikimedia Commons',
      status: mapped.length ? 'ok' : 'empty',
      count: mapped.length,
      error: null,
    });
  } else {
    sources.push({
      source: 'wikimedia_commons',
      name: 'Wikimedia Commons',
      status: 'error',
      count: 0,
      error: (wmResult.reason as Error)?.message ?? 'Wikimedia Commons could not be reached',
    });
  }

  photos.sort((a, b) => {
    if (a.match !== b.match) return a.match === 'at_coordinates' ? -1 : 1;
    return a.distanceMeters - b.distanceMeters;
  });

  return { photos: photos.slice(0, MAX_PHOTOS), sources };
}
