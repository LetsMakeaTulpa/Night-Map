import type { Place } from './types';
import { haversineMeters } from './geo';

export interface NearbyPlace {
  place: Place;
  /** Straight-line distance in metres; never a walking route. */
  distanceMeters: number;
}

export interface NearbyOptions {
  /** Place identifiers to leave out, such as the place the dossier is open for. */
  excludeIds?: Iterable<string>;
  /** Upper bound in metres (straight line). Defaults to 300. */
  withinMeters?: number;
  /** Maximum number of results. Defaults to 4. */
  limit?: number;
}

/**
 * Installed places nearest a coordinate. Used by location dossiers to link an
 * arbitrary address to the verified records Night Map actually holds nearby.
 */
export function nearestPlaces(
  places: Iterable<Place>,
  center: [number, number],
  options: NearbyOptions = {},
): NearbyPlace[] {
  const exclude = new Set(options.excludeIds ?? []);
  const within = options.withinMeters ?? 300;
  const limit = options.limit ?? 4;
  const found: NearbyPlace[] = [];
  for (const place of places) {
    if (exclude.has(place.id)) continue;
    const distanceMeters = haversineMeters(center, place.geometry.coordinates);
    if (distanceMeters <= within) found.push({ place, distanceMeters });
  }
  found.sort((a, b) => a.distanceMeters - b.distanceMeters || a.place.name.localeCompare(b.place.name));
  return found.slice(0, limit);
}
