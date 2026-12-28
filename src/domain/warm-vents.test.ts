import { describe, expect, it } from 'vitest';
import { dataset } from '../data';
import { CATEGORY_BY_ID } from './categories';

const vents = dataset.warmVents;
const ventPlaces = dataset.data.places.filter((place) => place.category === 'warm_vent');

describe('researched warm-air and steam vents', () => {
  it('installs every researched record as a map place with its resource', () => {
    expect(vents.records.length).toBeGreaterThan(0);
    expect(ventPlaces.length).toBe(vents.records.length);
    expect(dataset.categoryCounts.warm_vent).toBe(vents.records.length);
    for (const place of ventPlaces) {
      const resource = dataset.resourceByPlaceId.get(place.id);
      expect(resource).toBeDefined();
      expect(resource?.category).toBe('warm_vent');
      expect(resource?.serviceTypes).toContain('warm_air_vent');
    }
  });

  it('keeps the sentence, the reporter and the placement note behind every marker', () => {
    for (const record of vents.records) {
      expect(record.quote.length).toBeGreaterThan(20);
      expect(record.reportedBy.length).toBeGreaterThan(8);
      expect(record.markerPlacement.length).toBeGreaterThan(20);
      expect(dataset.sourceById.get(record.sourceId)).toBeDefined();

      const place = dataset.placeById.get(record.id);
      expect(place).toBeDefined();
      expect(place?.sourceIds).toEqual([record.sourceId]);
      expect(place?.description.length).toBeGreaterThan(40);

      const resource = dataset.resourceByPlaceId.get(record.id);
      expect(resource?.details.sourceQuote).toBe(record.quote);
      expect(resource?.details.markerPlacement).toBe(record.markerPlacement);
    }
  });

  it('places every vent inside the declared footprint, from a recorded match', () => {
    const [west, south, east, north] = dataset.data.meta.footprint.bbox;
    for (const record of vents.records) {
      const [lon, lat] = record.placement.coordinates;
      expect(lon).toBeGreaterThanOrEqual(west);
      expect(lon).toBeLessThanOrEqual(east);
      expect(lat).toBeGreaterThanOrEqual(south);
      expect(lat).toBeLessThanOrEqual(north);

      const geocode = vents.geocodes[record.id];
      expect(geocode).toBeDefined();
      expect(geocode.coordinates).toEqual(record.placement.coordinates);
      expect(geocode.retrievedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(geocode.query ?? geocode.element).toBeTruthy();

      const place = dataset.placeById.get(record.id);
      expect(place?.geometry.coordinates).toEqual(record.placement.coordinates);
    }
  });

  it('records how each marker was placed rather than pretending to a precise vent', () => {
    for (const record of vents.records) {
      if (record.placement.method === 'geocoded_address') {
        expect(record.placement.query).toBeTruthy();
        expect(record.placement.osmMatch).toBeTruthy();
        expect(record.markerPlacement.toLowerCase()).toMatch(/placed at the geocoded/);
      } else {
        expect(record.placement.element).toMatch(/^(node|way|relation)\/\d+$/);
        expect(record.markerPlacement.toLowerCase()).toMatch(/mapped element|mapped shaft/);
      }
    }
  });

  it('never turns a mapped vent into a warmth claim', () => {
    const mapped = vents.records.filter((record) => record.warmth === 'not_assessed');
    expect(mapped.length).toBeGreaterThan(0);
    for (const record of mapped) {
      expect(record.sourceId).toBe('src:osm-vents');
      const resource = dataset.resourceByPlaceId.get(record.id);
      expect(resource?.verification.status).toBe('community_mapped');
      expect(resource?.details.warmthReported).toBe('Warmth not assessed by the source');
      expect(resource?.availability.status).toBe('unknown');
      expect(resource?.availability.note.toLowerCase()).toContain('no warmth claim');
    }
  });

  it('keeps a reported steam vent separate from a monitored one', () => {
    const reported = vents.records.filter((record) => record.warmth === 'steam_reported');
    expect(reported.length).toBeGreaterThan(0);
    for (const record of reported) {
      const resource = dataset.resourceByPlaceId.get(record.id);
      expect(resource?.verification.status).toBe('community_reported');
      expect(resource?.availability.status).toBe('unknown');
      expect(resource?.lastVerifiedAt).toBeNull();
      expect(resource?.details.warmthReported).toBe('Steam reported at this location');
    }
  });

  it('keeps a named place unplaced when the source gives an area, not a point', () => {
    expect(vents.unplaced.length).toBeGreaterThan(0);
    for (const note of vents.unplaced) {
      expect(note.reason.length).toBeGreaterThan(40);
      expect(dataset.sourceById.has(note.sourceId)).toBe(true);
      expect(ventPlaces.some((place) => place.name === note.name)).toBe(false);
    }
  });

  it('states in the layer itself that this is not an inventory', () => {
    const category = CATEGORY_BY_ID.get('warm_vent');
    expect(category).toBeDefined();
    expect(category?.label).toMatch(/vent/i);
    expect(category?.serviceNote).toMatch(/not an inventory/i);
    expect(category?.description).toMatch(/never records who uses one/i);
    expect(vents.limitations).toMatch(/not an inventory/i);
    expect(vents.limitations).toMatch(/never a person/i);
  });

  it('registers the vent sources with the licence each one actually carries', () => {
    for (const source of vents.sources) {
      expect(dataset.sourceById.get(source.id)).toBeDefined();
      expect(source.retrievedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(source.limitations.length).toBeGreaterThan(40);
      if (source.id === 'src:osm-vents') expect(source.license).toContain('ODbL');
      expect(dataset.data.meta.counts.places).toBe(dataset.data.places.length);
    }
  });
});
