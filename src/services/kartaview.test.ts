import { describe, expect, it } from 'vitest';
import { kartaviewImageUrl } from './kartaview';

function decodeCdn(url: string | null): string | null {
  const prefix = 'https://cdn.kartaview.org/pr:sharp/';
  if (!url?.startsWith(prefix)) return null;
  return Buffer.from(url.slice(prefix.length), 'base64').toString('utf8');
}

describe('kartaviewImageUrl', () => {
  it('proxies a storage-relative path through the public CDN', () => {
    const url = kartaviewImageUrl('storage2/files/photo/2020/1/2/lth/123_456.jpg');
    expect(url).toMatch(/^https:\/\/cdn\.kartaview\.org\/pr:sharp\//);
    expect(decodeCdn(url)).toBe('https://storage2.openstreetcam.org/files/photo/2020/1/2/lth/123_456.jpg');
  });

  it('accepts an absolute storage path on the expected host', () => {
    const url = kartaviewImageUrl('storage9.openstreetcam.org/files/photo/a.jpg');
    expect(decodeCdn(url)).toBe('https://storage9.openstreetcam.org/files/photo/a.jpg');
  });

  it('rejects unrelated or empty paths', () => {
    expect(kartaviewImageUrl(null)).toBeNull();
    expect(kartaviewImageUrl('')).toBeNull();
    expect(kartaviewImageUrl('https://example.com/photo.jpg')).toBeNull();
  });
});
