import { describe, expect, it } from 'vitest';
import { dataset } from './index';
import { transitConnectionDataset, transitConnectionsMeta } from './transit-connections';
import { transitServiceMeta } from './transit-service';
import { planLastConnection } from '../domain/last-connection';

const WINDOW_START = 22 * 3600;
const WINDOW_END = 29 * 3600;

describe('transit-connections extract', () => {
  it('shares the service date and licence notice with the stop service file', () => {
    expect(transitConnectionsMeta.serviceDate).toBe(transitServiceMeta.serviceDate);
    expect(transitConnectionsMeta.serviceDay).toBe(transitServiceMeta.serviceDay);
    expect(transitConnectionsMeta.window).toBe('22:00–05:00 the following morning');
    expect(transitConnectionsMeta.notice).toBe(transitServiceMeta.notice);
    expect(transitConnectionsMeta.generatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('indexes the installed stops in the same order as transit.json', () => {
    expect(transitConnectionDataset.stopIds).toEqual(dataset.data.transit.map((stop) => stop.id));
    expect(new Set(transitConnectionDataset.stopIds).size).toBe(transitConnectionDataset.stopIds.length);
  });

  it('keeps every trip ordered and inside the night window', () => {
    const { trips, stopIds } = transitConnectionDataset;
    expect(trips.length).toBe(transitConnectionsMeta.counts.trips);
    expect(trips.length).toBeGreaterThan(0);

    let events = 0;
    for (const trip of trips) {
      expect(trip.route.length).toBeGreaterThan(0);
      expect(trip.stops.length).toBeGreaterThanOrEqual(2);
      events += trip.stops.length;

      let previousDeparture = -Infinity;
      for (const [stop, arrival, departure] of trip.stops) {
        expect(Number.isInteger(stop)).toBe(true);
        expect(stop).toBeGreaterThanOrEqual(0);
        expect(stop).toBeLessThan(stopIds.length);
        expect(departure).toBeGreaterThanOrEqual(WINDOW_START);
        expect(departure).toBeLessThan(WINDOW_END);
        expect(arrival).toBeGreaterThanOrEqual(previousDeparture);
        expect(arrival).toBeLessThanOrEqual(departure);
        previousDeparture = departure;
      }
    }

    expect(events).toBe(transitConnectionsMeta.counts.stopEvents);
    expect(transitConnectionsMeta.counts.routes).toBe(new Set(trips.map((trip) => trip.route)).size);
    expect(transitConnectionsMeta.counts.stops).toBeGreaterThan(400);
  });

  it('plans a real direct trip from the extract', () => {
    const trip = transitConnectionDataset.trips.find((candidate) => candidate.stops.length >= 3);
    expect(trip).toBeDefined();
    const [board, , departure] = trip!.stops[0];
    const [alight] = trip!.stops.at(-1)!;

    const result = planLastConnection(transitConnectionDataset, {
      originStopId: transitConnectionDataset.stopIds[board],
      destinationStopId: transitConnectionDataset.stopIds[alight],
      notBefore: departure,
    });

    expect(result.direct).not.toBeNull();
    expect(result.direct?.departure).toBeGreaterThanOrEqual(departure);
    expect(result.direct?.legs[0].route).toBe(trip!.route);
  });
});
