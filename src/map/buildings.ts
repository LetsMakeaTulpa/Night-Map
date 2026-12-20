/**
 * 3D buildings, loaded tile by tile.
 *
 * The extract holds fourteen thousand footprints — several megabytes of GeoJSON
 * — so nothing is bundled into the app shell. Tiles are fetched only at street
 * zoom, for every tile the view actually touches, and kept in an in-memory
 * cache. A tile that has been loaded stays held: the source is built from the
 * union of held tiles, so a camera move never unloads a chunk near the camera.
 * The service worker caches each tile the first time it is fetched, so the
 * second visit works offline.
 *
 * Feature properties are deliberately short, because they are repeated once per
 * building in files that a phone downloads:
 *   `h`  render height in metres
 *   `b`  base height in metres (0 unless the way is a building:part above ground)
 *   `hs` which rule produced `h` — 'tag' | 'levels' | 'type' | 'default'
 */
import type { LngLatBounds, Map as MapLibreMap } from 'maplibre-gl';
import buildingsMeta from '../data/buildings-meta.json';
import { tileKeysForView } from '../domain/tiles';

export const BUILDINGS_SOURCE_ID = 'buildings';
export const BUILDINGS_LAYER_ID = 'buildings-3d';
/** Matches the style layer's minzoom: below this the footprints would be unreadable. */
export const BUILDINGS_MIN_ZOOM = 14.6;
export const BUILDINGS_TILE_ZOOM = buildingsMeta.tileZoom;
export const BUILDINGS_AVAILABLE: readonly string[] = buildingsMeta.tileKeys;
export const BUILDINGS_COUNTS = buildingsMeta.counts;
export const BUILDINGS_HEIGHT_NOTE = buildingsMeta.heightNote;

export interface BuildingFeature {
  type: 'Feature';
  properties: { h: number; b: number; hs: 'tag' | 'levels' | 'type' | 'default' };
  geometry: { type: 'Polygon'; coordinates: number[][][] };
}

export interface BuildingCollection {
  type: 'FeatureCollection';
  features: BuildingFeature[];
}

const featureCache = new Map<string, BuildingFeature[]>();
const failedTiles = new Set<string>();
/** Every tile a view has asked for. Held tiles are never dropped by a camera move. */
const heldTiles = new Set<string>();

export function buildingsTileUrl(key: string): string {
  return `/buildings/${key}.json`;
}

/**
 * Tiles the view needs, all of them. Empty below street zoom.
 * There is no cap: a capped list dropped a chunk near the camera as soon as a
 * pan or tilt brought other tiles into the viewport first.
 */
export function tilesForView(bounds: LngLatBounds, zoom: number): string[] {
  if (zoom < BUILDINGS_MIN_ZOOM) return [];
  return tileKeysForView(
    {
      west: bounds.getWest(),
      south: bounds.getSouth(),
      east: bounds.getEast(),
      north: bounds.getNorth(),
    },
    BUILDINGS_TILE_ZOOM,
    BUILDINGS_AVAILABLE,
  );
}

/**
 * Add `keys` to the held set and return every held key. The map builds its
 * source from this union, so a tile loaded earlier stays on screen when the
 * view moves off it and back.
 */
export function holdTiles(keys: string[]): string[] {
  for (const key of keys) heldTiles.add(key);
  return [...heldTiles];
}

export function heldTileKeys(): string[] {
  return [...heldTiles];
}

/** Tiles of `keys` that are neither cached nor already known to be broken. */
export function tilesToFetch(keys: string[]): string[] {
  return keys.filter((key) => !featureCache.has(key) && !failedTiles.has(key));
}

export interface LoadOutcome {
  features: number;
  tilesHeld: number;
  failed: string[];
}

/**
 * Fetch any missing tiles and return everything cached for `keys`.
 * A failed tile is remembered so a slow request is not retried on every pan.
 */
export async function loadBuildingTiles(keys: string[]): Promise<LoadOutcome> {
  const wanted = tilesToFetch(keys);
  if (wanted.length > 0) {
    const results = await Promise.all(
      wanted.map(async (key) => {
        try {
          const response = await fetch(buildingsTileUrl(key));
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const payload = (await response.json()) as BuildingCollection;
          if (!Array.isArray(payload.features)) throw new Error('unexpected tile payload');
          featureCache.set(key, payload.features);
          return null;
        } catch (err) {
          console.info('[night-map] building tile unavailable', key, (err as Error).message);
          failedTiles.add(key);
          return key;
        }
      }),
    );
    const failed = results.filter((key): key is string => key !== null);
    return { features: countFeatures(keys), tilesHeld: featureCache.size, failed };
  }
  return { features: countFeatures(keys), tilesHeld: featureCache.size, failed: [] };
}

function countFeatures(keys: string[]): number {
  return keys.reduce((total, key) => total + (featureCache.get(key)?.length ?? 0), 0);
}

export function buildingCollection(keys: string[]): BuildingCollection {
  const features: BuildingFeature[] = [];
  for (const key of keys) {
    const tile = featureCache.get(key);
    if (tile) features.push(...tile);
  }
  return { type: 'FeatureCollection', features };
}

/** Read path used by the map: the tiles the current view should show. */
export function visibleTileKeys(map: MapLibreMap): string[] {
  return tilesForView(map.getBounds(), map.getZoom());
}

export function failedTileCount(): number {
  return failedTiles.size;
}

/** Only for tests: clears the in-memory tile cache. */
export function resetBuildingCache(): void {
  featureCache.clear();
  failedTiles.clear();
  heldTiles.clear();
}
