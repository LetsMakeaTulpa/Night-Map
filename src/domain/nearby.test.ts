import { describe, expect, it } from 'vitest';
import type { Place } from './types';
import { nearestPlaces } from './nearby';

function place(id: string, name: string, longitude: number, latitude: number): Place {
  return {
    id,
    name,
    category: 'services',
    geometry: { type: 'Point', coordinates: [longitude, latitude] },
    address: null,
    addressType: 'point',
    description: '',
    accessibility: { status: 'not_documented', note: '' },
    sourceIds: [],
    status: 'unknown',
    locationPrecision: 'dataset_point',
    neighborhood: null,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  };
}

// Around Civic Center: 0.001 degrees of longitude at 37.78 is about 88 m.
const near = place('near', 'Nearest', -122.4120, 37.7800);
const middle = place('middle', 'Middle', -122.4140, 37.7800);
const far = place('far', 'Far', -122.4200, 37.7800);

describe('nearestPlaces', () => {
  it('orders installed places by straight-line distance and applies the limit', () => {
    const result = nearestPlaces([far, middle, near], [-122.4115, 37.7800], { limit: 2 });
    expect(result.map((entry) => entry.place.id)).toEqual(['near', 'middle']);
    expect(result[0].distanceMeters).toBeLessThan(result[1].distanceMeters);
  });

  it('excludes the place the dossier is open for', () => {
    const result = nearestPlaces([near, middle], [-122.4115, 37.7800], { excludeIds: ['near'] });
    expect(result.map((entry) => entry.place.id)).toEqual(['middle']);
  });

  it('drops places beyond the radius and returns an empty list when nothing is close', () => {
    const result = nearestPlaces([far], [-122.4115, 37.7800], { withinMeters: 300 });
    expect(result).toEqual([]);
  });

  it('breaks distance ties by name so ordering is stable', () => {
    const b = place('b', 'Bravo', -122.4115, 37.7810);
    const a = place('a', 'Alpha', -122.4115, 37.7810);
    const result = nearestPlaces([b, a], [-122.4115, 37.7800]);
    expect(result.map((entry) => entry.place.name)).toEqual(['Alpha', 'Bravo']);
  });
});
