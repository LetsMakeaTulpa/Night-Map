import { describe, expect, it } from 'vitest';
import { kartaviewCapturedAt, kartaviewImageUrl } from './kartaview';

/** The CDN takes a base64 copy of the stored file URL, padding removed. */
function cdn(stored: string): string {
  return `https://cdn.kartaview.org/pr:sharp/${btoa(stored).replace(/=+$/, '')}`;
}

describe('kartaviewImageUrl', () => {
  it('maps a storage-relative path to the public CDN, not the dead storage host', () => {
    const url = kartaviewImageUrl('storage2/files/photo/2020/1/2/lth/123_456.jpg');
    expect(url).toBe(cdn('https://storage2.openstreetcam.org/files/photo/2020/1/2/lth/123_456.jpg'));
    expect(url).not.toContain('storage2.openstreetcam.org/files');
  });

  it('accepts an absolute storage path and normalises the host', () => {
    expect(kartaviewImageUrl('storage9.openstreetcam.org/files/photo/a.jpg')).toBe(
      cdn('https://storage9.openstreetcam.org/files/photo/a.jpg'),
    );
    expect(kartaviewImageUrl('https://storage1.openstreetcam.org/files/photo/b.jpg')).toBe(
      cdn('https://storage1.openstreetcam.org/files/photo/b.jpg'),
    );
  });

  it('rejects unrelated or empty paths', () => {
    expect(kartaviewImageUrl(null)).toBeNull();
    expect(kartaviewImageUrl('')).toBeNull();
    expect(kartaviewImageUrl('https://example.com/photo.jpg')).toBeNull();
  });
});

describe('kartaviewCapturedAt', () => {
  it('prefers the capture date over the upload timestamp', () => {
    expect(
      kartaviewCapturedAt({
        shot_date: '2017-03-21 17:45:18.000',
        timestamp: '1490154529',
        date_added: '2017-03-22 03:48:49',
      }),
    ).toBe(Date.parse('2017-03-21T17:45:18Z'));
  });

  it('falls back to the upload timestamp when no capture date exists', () => {
    expect(kartaviewCapturedAt({ timestamp: '1490154529' })).toBe(1490154529000);
    expect(kartaviewCapturedAt({})).toBeNull();
  });
});
