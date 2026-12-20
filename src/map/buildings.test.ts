import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LngLatBounds } from 'maplibre-gl';
import meta from '../data/buildings-meta.json';
import { tileKeysForBbox } from '../domain/tiles';
import {
  BUILDINGS_AVAILABLE,
  BUILDINGS_COUNTS,
  BUILDINGS_MIN_ZOOM,
  BUILDINGS_TILE_ZOOM,
  buildingCollection,
  buildingsTileUrl,
  heldTileKeys,
  holdTiles,
  loadBuildingTiles,
  resetBuildingCache,
  tilesForView,
  tilesToFetch,
} from './buildings';

function fakeBounds(west: number, south: number, east: number, north: number): LngLatBounds {
  return {
    getWest: () => west,
    getSouth: () => south,
    getEast: () => east,
    getNorth: () => north,
  } as unknown as LngLatBounds;
}

afterEach(() => {
  resetBuildingCache();
  vi.unstubAllGlobals();
});

describe('the shipped building tiles', () => {
  it('sit inside the grid the app computes from the same bounding box', () => {
    const grid = new Set(tileKeysForBbox(meta.bbox as [number, number, number, number], BUILDINGS_TILE_ZOOM));
    for (const key of BUILDINGS_AVAILABLE) expect(grid.has(key)).toBe(true);
  });

  it('are all named at the tile zoom the manifest declares', () => {
    for (const key of BUILDINGS_AVAILABLE) {
      const parts = key.split('/').map(Number);
      expect(parts).toHaveLength(3);
      expect(parts[0]).toBe(BUILDINGS_TILE_ZOOM);
      expect(parts.every(Number.isFinite)).toBe(true);
    }
  });

  it('accounts for every height: tagged, storey count or estimate', () => {
    expect(BUILDINGS_COUNTS.withHeightTag + BUILDINGS_COUNTS.withLevels + BUILDINGS_COUNTS.guessed).toBe(
      BUILDINGS_COUNTS.buildings,
    );
    // If this ever hits zero the legend stops mentioning estimates, which would
    // be the moment the layer starts overstating what it knows.
    expect(BUILDINGS_COUNTS.guessed).toBeGreaterThan(0);
  });

  it('keeps the extract lighter than a bundled layer would be', () => {
    expect(BUILDINGS_AVAILABLE.length).toBeGreaterThan(0);
    expect(meta.bytes.largest).toBeLessThan(1_000_000);
  });
});

describe('tilesForView', () => {
  it('loads nothing down at city zoom', () => {
    expect(tilesForView(fakeBounds(-122.43, 37.76, -122.39, 37.8), 12)).toEqual([]);
    expect(tilesForView(fakeBounds(-122.43, 37.76, -122.39, 37.8), BUILDINGS_MIN_ZOOM - 0.1)).toEqual([]);
  });

  it('returns every shipped tile the view touches, with no three-tile cap', () => {
    const keys = tilesForView(fakeBounds(-122.43, 37.76, -122.39, 37.8), 16.4);
    expect(keys.length).toBeGreaterThan(3);
    for (const key of keys) expect(BUILDINGS_AVAILABLE).toContain(key);
  });

  it('returns the whole shipped set for a view that covers the footprint', () => {
    const keys = tilesForView(fakeBounds(-122.45, 37.74, -122.37, 37.82), 16.4);
    expect(new Set(keys)).toEqual(new Set(BUILDINGS_AVAILABLE));
  });

  it('never returns a tile twice', () => {
    const keys = tilesForView(fakeBounds(-122.45, 37.74, -122.37, 37.82), 16.4);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('held tiles', () => {
  it('keeps every tile a view has asked for, across camera moves', () => {
    const first = tilesForView(fakeBounds(-122.424, 37.786, -122.416, 37.792), 16.4);
    const second = tilesForView(fakeBounds(-122.416, 37.786, -122.408, 37.792), 16.4);
    const heldAfterFirst = holdTiles(first);
    const heldAfterSecond = holdTiles(second);
    for (const key of first) expect(heldAfterSecond).toContain(key);
    expect(heldAfterSecond.length).toBeGreaterThanOrEqual(heldAfterFirst.length);
    expect(new Set(heldTileKeys())).toEqual(new Set(heldAfterSecond));
  });

  it('clears held tiles only when the cache is reset for tests', () => {
    holdTiles(['14/2620/6331']);
    expect(heldTileKeys()).toEqual(['14/2620/6331']);
    resetBuildingCache();
    expect(heldTileKeys()).toEqual([]);
  });
});

describe('tile fetching', () => {
  it('asks for a tile once and builds the same URL the build script wrote', () => {
    expect(tilesToFetch(['14/2620/6331'])).toEqual(['14/2620/6331']);
    expect(buildingsTileUrl('14/2620/6331')).toBe('/buildings/14/2620/6331.json');
  });

  it('loads a tile once, keeps it cached and builds a collection from held keys', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        features: [
          {
            type: 'Feature',
            properties: { h: 12, b: 0, hs: 'levels' },
            geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] },
          },
        ],
      }),
    }));
    vi.stubGlobal('fetch', fetchMock);
    const first = await loadBuildingTiles(['14/2620/6331']);
    expect(first.features).toBe(1);
    expect(first.failed).toEqual([]);
    const second = await loadBuildingTiles(['14/2620/6331']);
    expect(second.features).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(buildingCollection(['14/2620/6331']).features).toHaveLength(1);
    expect(tilesToFetch(['14/2620/6331'])).toEqual([]);
  });

  it('remembers a failed tile so a slow request is not retried on every pan', async () => {
    const fetchMock = vi.fn(async () => ({ ok: false, status: 404 }));
    vi.stubGlobal('fetch', fetchMock);
    const outcome = await loadBuildingTiles(['14/2620/6331']);
    expect(outcome.failed).toEqual(['14/2620/6331']);
    expect(tilesToFetch(['14/2620/6331'])).toEqual([]);
    await loadBuildingTiles(['14/2620/6331']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
