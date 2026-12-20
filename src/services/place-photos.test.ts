import { describe, expect, it } from 'vitest';
import {
  fetchPlacePhotos,
  fromCommons,
  fromKartaview,
  matchLevel,
  rankPhotos,
  CLOSE_MATCH_METRES,
} from './place-photos';
import type { KartaViewPhoto } from './kartaview';
import type { CommonsPhoto } from './commons';

const center: [number, number] = [-122.4115, 37.7845];

function kv(overrides: Partial<KartaViewPhoto> = {}): KartaViewPhoto {
  return {
    id: 'kv1',
    sequenceId: 'seq1',
    coordinates: [-122.4116, 37.7846],
    capturedAt: Date.UTC(2024, 4, 1),
    heading: 90,
    distanceMeters: 14,
    thumbUrl: 'https://cdn.kartaview.org/pr:sharp/abc',
    creator: 'mapper',
    ...overrides,
  };
}

function wc(overrides: Partial<CommonsPhoto> = {}): CommonsPhoto {
  return {
    id: 'commons:1',
    pageTitle: 'Some building.jpg',
    pageUrl: 'https://commons.wikimedia.org/wiki/File:Some_building.jpg',
    imageUrl: 'https://upload.wikimedia.org/thumb/Some_building.jpg',
    coordinates: [-122.41155, 37.78452],
    distanceMeters: 5,
    capturedAt: '2023-06-10',
    creator: 'A photographer',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    description: null,
    ...overrides,
  };
}

describe('photo mapping', () => {
  it('labels a geotagged image within the close threshold as a close match, not an exact photo', () => {
    expect(matchLevel(CLOSE_MATCH_METRES)).toBe('close');
    expect(matchLevel(CLOSE_MATCH_METRES + 0.1)).toBe('nearby');
    expect(matchLevel(null)).toBe('nearby');
  });

  it('keeps source, creator, licence, capture date and distance on a KartaView frame', () => {
    const photo = fromKartaview(kv());
    expect(photo.source).toBe('kartaview');
    expect(photo.kind).toBe('street_level');
    expect(photo.creator).toBe('mapper');
    expect(photo.capturedAt).toBe('2024-05-01');
    expect(photo.distanceMeters).toBe(14);
    expect(photo.license).toBe('CC BY-SA');
    expect(photo.pageUrl).toBe('https://kartaview.org/photo/kv1');
  });

  it('keeps attribution and licence link on a Commons photo', () => {
    const photo = fromCommons(wc());
    expect(photo.source).toBe('wikimedia_commons');
    expect(photo.kind).toBe('place_photo');
    expect(photo.creator).toBe('A photographer');
    expect(photo.license).toBe('CC BY-SA 4.0');
    expect(photo.licenseUrl).toContain('creativecommons.org');
    expect(photo.match).toBe('close');
  });
});

describe('rankPhotos', () => {
  it('puts close matches first, then nearest, and prefers a dated place photo on a tie', () => {
    const streetNear = fromKartaview(kv({ id: 'street-near', distanceMeters: 4 }));
    const placeClose = fromCommons(wc({ id: 'commons:close', distanceMeters: 20 }));
    const placeTie = fromCommons(wc({ id: 'commons:tie', distanceMeters: 4 }));
    const far = fromKartaview(kv({ id: 'street-far', distanceMeters: 90 }));
    const ranked = rankPhotos([far, streetNear, placeClose, placeTie]);
    expect(ranked.map((photo) => photo.id)).toEqual([
      'commons:tie',
      'kartaview:street-near',
      'commons:close',
      'kartaview:street-far',
    ]);
  });
});

describe('fetchPlacePhotos', () => {
  it('merges both sources and reports each source separately', async () => {
    const outcome = await fetchPlacePhotos(center, {
      deps: {
        kartaview: async () => [kv()],
        commons: async () => [wc(), wc({ id: 'commons:2', distanceMeters: 80 })],
      },
    });
    expect(outcome.photos).toHaveLength(3);
    expect(outcome.photos[0].source).toBe('wikimedia_commons');
    expect(outcome.sources.map((s) => [s.id, s.status, s.count])).toEqual([
      ['kartaview', 'ok', 1],
      ['wikimedia_commons', 'ok', 2],
    ]);
  });

  it('keeps the working source when the other provider fails', async () => {
    const outcome = await fetchPlacePhotos(center, {
      deps: {
        kartaview: async () => {
          throw new Error('KartaView returned HTTP 429');
        },
        commons: async () => [wc()],
      },
    });
    expect(outcome.photos).toHaveLength(1);
    const kvSource = outcome.sources.find((source) => source.id === 'kartaview');
    expect(kvSource?.status).toBe('error');
    expect(kvSource?.error).toContain('429');
    expect(outcome.sources.find((source) => source.id === 'wikimedia_commons')?.status).toBe('ok');
  });

  it('reports honest empty and error states when nothing is found', async () => {
    const empty = await fetchPlacePhotos(center, {
      deps: { kartaview: async () => [], commons: async () => [] },
    });
    expect(empty.photos).toEqual([]);
    expect(empty.sources.every((source) => source.status === 'empty')).toBe(true);

    const failed = await fetchPlacePhotos(center, {
      deps: {
        kartaview: async () => {
          throw new Error('offline');
        },
        commons: async () => {
          throw new Error('offline');
        },
      },
    });
    expect(failed.photos).toEqual([]);
    expect(failed.sources.every((source) => source.status === 'error')).toBe(true);
  });

  it('drops Commons entries without an image URL', async () => {
    const outcome = await fetchPlacePhotos(center, {
      deps: { kartaview: async () => [], commons: async () => [wc({ imageUrl: '' }), wc()] },
    });
    expect(outcome.photos).toHaveLength(1);
  });
});
