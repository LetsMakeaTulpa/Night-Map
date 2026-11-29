import { describe, expect, it } from 'vitest';
import { callStatus, callStatusCounts, filterDispatchedCalls } from './call-filters';
import type { IncidentCollection, IncidentFeature } from './incident-shape';

const feature = (
  at: string,
  bucket: string,
  closedAt: string | null = null,
): IncidentFeature => ({
  type: 'Feature',
  properties: {
    kind: 'TRAFFIC COLLISION',
    bucket,
    at,
    closedAt,
  },
  geometry: { type: 'Point', coordinates: [-122.42, 37.77] },
});

const collection = (features: IncidentFeature[]): IncidentCollection => ({
  type: 'FeatureCollection',
  features,
});

// Noon in San Francisco on a PST day.
const now = new Date('2026-11-24T12:00:00-08:00');

describe('dispatched-call filters', () => {
  it('selects the requested San Francisco window', () => {
    const calls = collection([
      feature('2026-11-24T11:50:00.000', 'traffic'),
      feature('2026-11-24T11:40:00.000', 'traffic'),
      feature('2026-11-24T10:30:00.000', 'police'),
      feature('2026-11-24T09:50:00.000', 'other'),
      feature('2026-11-24T00:05:00.000', 'fire_ems'),
      feature('2026-11-23T23:55:00.000', 'infrastructure'),
    ]);

    expect(
      filterDispatchedCalls(calls, { type: 'all', window: '15m' }, now).features.map(
        (entry) => entry.properties.at,
      ),
    ).toEqual(['2026-11-24T11:50:00.000']);
    expect(
      filterDispatchedCalls(calls, { type: 'all', window: '2h' }, now).features,
    ).toHaveLength(3);
    expect(
      filterDispatchedCalls(calls, { type: 'all', window: 'today' }, now).features,
    ).toHaveLength(5);
  });

  it('combines a call-type group with the time window', () => {
    const calls = collection([
      feature('2026-11-24T11:50:00.000', 'traffic'),
      feature('2026-11-24T11:45:00.000', 'police'),
      feature('2026-11-24T11:40:00.000', 'traffic'),
    ]);
    const filtered = filterDispatchedCalls(calls, { type: 'traffic', window: '15m' }, now);
    expect(filtered.features).toHaveLength(1);
    expect(filtered.features[0].properties.at).toBe('2026-11-24T11:50:00.000');
  });

  it('uses the close time, not a disposition guess, for active versus closed', () => {
    const active = feature('2026-11-24T11:50:00.000', 'police');
    const closed = feature('2026-11-24T11:40:00.000', 'police', '2026-11-24T11:55:00.000');
    expect(callStatus(active.properties)).toBe('active');
    expect(callStatus(closed.properties)).toBe('closed');
    expect(callStatusCounts(collection([active, closed, active]))).toEqual({ active: 2, closed: 1 });
  });
});
