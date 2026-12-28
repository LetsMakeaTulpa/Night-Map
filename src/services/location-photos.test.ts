import { describe, expect, it } from 'vitest';
import {
  classifyPhotoMatch,
  fetchLocationPhotos,
  normalizeCommonsPhoto,
  normalizeKartaviewPhoto,
  photoAttribution,
} from './location-photos';
import {
  cleanMetadata,
  commonsSearchUrl,
  parseCommonsDate,
  parseCommonsResponse,
} from './wikimedia';
import type { KartaViewPhoto } from './kartaview';

const CENTER: [number, number] = [-122.4058, 37.7855];

describe('classifyPhotoMatch', () => {
  it('never calls a photo exact, even at the point', () => {
    const near = classifyPhotoMatch(4);
    expect(near.match).toBe('at_coordinates');
    expect(near.matchNote).toMatch(/not confirmation that the photo shows this exact place/);
  });

  it('labels anything beyond 25 m as nearby', () => {
    expect(classifyPhotoMatch(25).match).toBe('at_coordinates');
    const far = classifyPhotoMatch(26);
    expect(far.match).toBe('nearby');
    expect(far.matchNote).toMatch(/neighbouring frontage/);
  });
});

describe('photoAttribution', () => {
  it('names the author, licence and source when all are supplied', () => {
    expect(photoAttribution('Wikimedia Commons', 'Evan0512', 'CC BY-SA 4.0')).toBe(
      '© Evan0512 · CC BY-SA 4.0 · Wikimedia Commons',
    );
  });

  it('says when the author or licence is unknown instead of inventing one', () => {
    expect(photoAttribution('KartaView', null, 'CC BY-SA')).toBe(
      '© Unknown author (KartaView) · CC BY-SA · KartaView',
    );
    expect(photoAttribution('Wikimedia Commons', 'Someone', null)).toMatch(/licence not stated/);
  });
});

describe('Commons response parsing', () => {
  const payload = {
    query: {
      pages: {
        '1': {
          pageid: 1,
          title: 'File:Market Street and 4th Street Dec 16 2022.jpg',
          coordinates: [{ lat: 37.785606, lon: -122.405806 }],
          imageinfo: [
            {
              url: 'https://upload.wikimedia.org/wikipedia/commons/8/87/example.jpg',
              descriptionurl: 'https://commons.wikimedia.org/wiki/File:Market_Street_and_4th_Street_Dec_16_2022.jpg',
              thumburl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/87/example.jpg/960px-example.jpg',
              mime: 'image/jpeg',
              extmetadata: {
                Artist: { value: '<a href="/wiki/User:Evan0512">Evan0512</a>' },
                LicenseShortName: { value: 'CC BY-SA 4.0' },
                LicenseUrl: { value: 'https://creativecommons.org/licenses/by-sa/4.0' },
                DateTimeOriginal: { value: '16 December 2022' },
                ImageDescription: { value: 'Market Street &amp; 4th Street' },
              },
            },
          ],
        },
        '2': {
          pageid: 2,
          title: 'File:No licence photo.jpg',
          coordinates: [{ lat: 37.7855, lon: -122.4058 }],
          imageinfo: [
            {
              url: 'https://upload.wikimedia.org/wikipedia/commons/a/aa/nolicence.jpg',
              descriptionurl: 'https://commons.wikimedia.org/wiki/File:No_licence_photo.jpg',
              thumburl: 'https://thumb.wikimedia.org/wikipedia/commons/a/aa/nolicence.jpg',
              mime: 'image/jpeg',
              extmetadata: { Artist: { value: 'Unknown' } },
            },
          ],
        },
        '3': {
          pageid: 3,
          title: 'File:Map.svg',
          coordinates: [{ lat: 37.7855, lon: -122.4058 }],
          imageinfo: [
            {
              url: 'https://upload.wikimedia.org/wikipedia/commons/a/aa/map.svg',
              descriptionurl: 'https://commons.wikimedia.org/wiki/File:Map.svg',
              mime: 'image/svg+xml',
              extmetadata: { LicenseShortName: { value: 'CC0' } },
            },
          ],
        },
      },
    },
  };

  it('keeps licensed raster photos with metadata and counts unlicensed files', () => {
    const result = parseCommonsResponse(payload, CENTER);
    expect(result.photos).toHaveLength(1);
    expect(result.skippedNoLicense).toBe(1);
    const photo = result.photos[0];
    expect(photo.author).toBe('Evan0512');
    expect(photo.license).toBe('CC BY-SA 4.0');
    expect(photo.licenseUrl).toBe('https://creativecommons.org/licenses/by-sa/4.0');
    expect(photo.description).toBe('Market Street & 4th Street');
    expect(photo.pageUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    expect(photo.distanceMeters).toBeGreaterThan(10);
    expect(photo.capturedAt).not.toBeNull();
  });

  it('requests only file pages with coordinates and image info', () => {
    const url = new URL(commonsSearchUrl(CENTER));
    expect(url.searchParams.get('generator')).toBe('geosearch');
    expect(url.searchParams.get('ggscoord')).toBe('37.7855|-122.4058');
    expect(url.searchParams.get('prop')).toBe('coordinates|imageinfo');
    expect(url.searchParams.get('origin')).toBe('*');
  });

  it('cleans HTML and parses date strings without inventing a day', () => {
    expect(cleanMetadata('<b>Jane&nbsp;Doe</b>')).toBe('Jane Doe');
    expect(parseCommonsDate('Taken on 22 January 2016')).toBe(Date.parse('22 January 2016 UTC'));
    expect(parseCommonsDate('unknown')).toBeNull();
  });
});

describe('normalizing source photos', () => {
  it('keeps capture date, author, distance and source page for a KartaView photo', () => {
    const kv: KartaViewPhoto = {
      id: '1332839149',
      sequenceId: '3701689',
      coordinates: [-122.406603, 37.785206],
      capturedAt: Date.UTC(2021, 5, 30, 22, 51, 6),
      heading: 229.67,
      distanceMeters: 107,
      thumbUrl: 'https://cdn.kartaview.org/pr:sharp/abc',
      pageUrl: 'https://kartaview.org/photo/1332839149',
      author: 'dennis-g-d',
    };
    const photo = normalizeKartaviewPhoto(kv);
    expect(photo.source).toBe('kartaview');
    expect(photo.author).toBe('dennis-g-d');
    expect(photo.match).toBe('nearby');
    expect(photo.missingAttribution).toBe(false);
    expect(photo.attribution).toBe('© dennis-g-d · CC BY-SA · KartaView');
    expect(photo.capturedAt).toBe(Date.UTC(2021, 5, 30, 22, 51, 6));
  });

  it('marks a Commons photo with missing author honestly', () => {
    const photo = normalizeCommonsPhoto({
      id: '1',
      title: 'Example.jpg',
      coordinates: CENTER,
      capturedAt: null,
      author: null,
      license: 'CC BY 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0',
      imageUrl: 'https://thumb.wikimedia.org/example.jpg',
      fullUrl: 'https://upload.wikimedia.org/example.jpg',
      pageUrl: 'https://commons.wikimedia.org/wiki/File:Example.jpg',
      distanceMeters: 0,
      description: null,
    });
    expect(photo.match).toBe('at_coordinates');
    expect(photo.missingAttribution).toBe(true);
    expect(photo.attribution).toMatch(/Unknown author/);
  });
});

describe('fetchLocationPhotos', () => {
  const kv: KartaViewPhoto = {
    id: 'kv-1',
    sequenceId: null,
    coordinates: [-122.4062, 37.7856],
    capturedAt: null,
    heading: null,
    distanceMeters: 60,
    thumbUrl: 'https://cdn.kartaview.org/pr:sharp/a3Yx',
    pageUrl: 'https://kartaview.org/photo/kv-1',
    author: null,
  };

  it('merges both sources and reports each source status', async () => {
    const result = await fetchLocationPhotos(CENTER, {
      fetchKartaview: async () => [kv],
      fetchCommons: async () => ({
        photos: [
          {
            id: 'wm-1',
            title: 'Nearby.jpg',
            coordinates: [-122.4059, 37.7856],
            capturedAt: null,
            author: 'A photographer',
            license: 'CC BY 4.0',
            licenseUrl: null,
            imageUrl: 'https://thumb.wikimedia.org/a.jpg',
            fullUrl: null,
            pageUrl: 'https://commons.wikimedia.org/wiki/File:Nearby.jpg',
            distanceMeters: 12,
            description: null,
          },
        ],
        skippedNoLicense: 0,
      }),
    });
    expect(result.photos.map((photo) => photo.source)).toEqual(['wikimedia_commons', 'kartaview']);
    expect(result.sources).toEqual([
      { source: 'kartaview', name: 'KartaView', status: 'ok', count: 1, error: null },
      { source: 'wikimedia_commons', name: 'Wikimedia Commons', status: 'ok', count: 1, error: null },
    ]);
  });

  it('keeps one source working when the other fails', async () => {
    const result = await fetchLocationPhotos(CENTER, {
      fetchKartaview: async () => [kv],
      fetchCommons: async () => {
        throw new Error('HTTP 503');
      },
    });
    expect(result.photos).toHaveLength(1);
    expect(result.sources.find((source) => source.source === 'wikimedia_commons')).toMatchObject({
      status: 'error',
      count: 0,
      error: 'HTTP 503',
    });
  });
});
