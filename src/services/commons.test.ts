import { describe, expect, it } from 'vitest';
import { commonsDate, commonsSearchUrl, parseCommonsResponse, plainText } from './commons';

describe('plainText', () => {
  it('strips wiki/HTML markup and collapses whitespace', () => {
    expect(plainText('<a href="//commons.wikimedia.org/wiki/User:Funcrunch">Pax Ahimsa Gethen</a>')).toBe(
      'Pax Ahimsa Gethen',
    );
    expect(plainText('  A &amp; B  ')).toBe('A & B');
    expect(plainText(undefined)).toBeNull();
  });

  it('truncates long descriptions with an ellipsis', () => {
    const text = plainText('word '.repeat(80), 40);
    expect(text?.length).toBeLessThanOrEqual(40);
    expect(text?.endsWith('…')).toBe(true);
  });
});

describe('commonsDate', () => {
  it('keeps the calendar date from ISO and free-text dates', () => {
    expect(commonsDate('2016-08-28 14:45:26')).toBe('2016-08-28');
    expect(commonsDate('28 August 2016')).toBe('2016-08-28');
    expect(commonsDate('circa 1920')).toBe('1920');
  });

  it('returns null when no date can be read', () => {
    expect(commonsDate('unknown')).toBeNull();
  });
});

describe('commonsSearchUrl', () => {
  it('asks for geotagged files around the coordinates without an API key', () => {
    const url = new URL(commonsSearchUrl([-122.4115, 37.7845]));
    expect(url.hostname).toBe('commons.wikimedia.org');
    expect(url.searchParams.get('generator')).toBe('geosearch');
    expect(url.searchParams.get('ggscoord')).toBe('37.7845|-122.4115');
    expect(url.searchParams.get('ggsnamespace')).toBe('6');
    expect(url.searchParams.get('prop')).toBe('imageinfo|coordinates');
    expect(url.searchParams.get('origin')).toBe('*');
    expect(url.searchParams.has('key')).toBe(false);
  });
});

describe('parseCommonsResponse', () => {
  const center: [number, number] = [-122.4115, 37.7845];
  const payload = {
    query: {
      pages: {
        '1': {
          pageid: 1,
          title: 'File:Cafe front.jpg',
          coordinates: [{ lat: 37.78455, lon: -122.41155 }],
          imageinfo: [
            {
              thumburl: 'https://upload.wikimedia.org/thumb/Cafe_front.jpg',
              descriptionurl: 'https://commons.wikimedia.org/wiki/File:Cafe_front.jpg',
              mime: 'image/jpeg',
              extmetadata: {
                Artist: { value: '<a href="//commons.wikimedia.org/wiki/User:X">Sam Lee</a>' },
                LicenseShortName: { value: 'CC BY-SA 4.0' },
                LicenseUrl: { value: 'https://creativecommons.org/licenses/by-sa/4.0' },
                DateTimeOriginal: { value: '2019-03-04 10:11:12' },
                ImageDescription: { value: 'The café front at dusk' },
              },
            },
          ],
        },
        '2': {
          pageid: 2,
          title: 'File:Map.svg',
          imageinfo: [{ thumburl: 'https://upload.wikimedia.org/thumb/Map.svg', mime: 'image/svg+xml' }],
        },
        '3': {
          pageid: 3,
          title: 'File:No location.jpg',
          imageinfo: [{ url: 'https://upload.wikimedia.org/No_location.jpg', mime: 'image/jpeg' }],
        },
      },
    },
  };

  it('keeps only raster images and records attribution, licence, date and distance', () => {
    const photos = parseCommonsResponse(payload, center);
    expect(photos).toHaveLength(2);
    const [first] = photos;
    expect(first.id).toBe('commons:1');
    expect(first.pageTitle).toBe('Cafe front.jpg');
    expect(first.creator).toBe('Sam Lee');
    expect(first.license).toBe('CC BY-SA 4.0');
    expect(first.licenseUrl).toContain('by-sa/4.0');
    expect(first.capturedAt).toBe('2019-03-04');
    expect(first.imageUrl).toContain('upload.wikimedia.org');
    expect(first.distanceMeters).not.toBeNull();
    expect(first.distanceMeters!).toBeLessThan(30);
  });

  it('orders by distance and leaves an unlocated file unranked with null distance', () => {
    const photos = parseCommonsResponse(payload, center);
    expect(photos[0].id).toBe('commons:1');
    expect(photos[1].id).toBe('commons:3');
    expect(photos[1].coordinates).toBeNull();
    expect(photos[1].distanceMeters).toBeNull();
  });
});
