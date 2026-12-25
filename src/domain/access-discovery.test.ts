import { describe, expect, it } from 'vitest';
import type { Filters, Observation, Place, Resource } from './types';
import {
  latestFieldAccess,
  opensAtAllTimes,
  spaceAccessBasis,
  spaceAccessFor,
  spaceObservationType,
} from './access-discovery';
import { matchesFilters } from '../state/selectors';

const place = (overrides: Partial<Place> = {}): Place => ({
  id: 'place:sfgov:popos:test',
  name: 'Test POPOS',
  category: 'popos',
  geometry: { type: 'Point', coordinates: [-122.4, 37.79] },
  address: '100 Test St',
  addressType: 'street_address',
  description: '',
  accessibility: { status: 'not_documented', note: '' },
  sourceIds: ['src:sfgov-popos'],
  status: 'unknown',
  locationPrecision: 'dataset_point',
  neighborhood: null,
  createdAt: '2026-10-28',
  updatedAt: '2026-10-28',
  ...overrides,
});

const resource = (details: Record<string, string | boolean | null> = {}): Resource => ({
  id: 'res:t',
  placeId: 'place:sfgov:popos:test',
  name: 'Test POPOS',
  category: 'popos',
  serviceTypes: ['public_open_space'],
  cost: { kind: 'free', note: null },
  eligibility: null,
  intake: null,
  hours: null,
  hoursNote: null,
  availability: { status: 'unknown', note: '' },
  officialContact: null,
  sourceIds: ['src:sfgov-popos'],
  sourceUpdatedAt: '2026-10-28',
  lastVerifiedAt: null,
  verification: { status: 'official_source', label: 'City POPOS inventory', note: '' },
  details,
  license: 'PDDL 1.0',
});

const observation = (overrides: Partial<Observation> = {}): Observation => ({
  id: 'obs:t',
  kind: 'fieldnote',
  placeId: 'place:sfgov:popos:test',
  placeName: 'Test POPOS',
  geometry: null,
  type: 'popos_observation',
  note: 'Walked through at dusk.',
  observedAt: '2026-12-01T18:00',
  recordedAt: '2026-12-01T18:05',
  photo: null,
  visibility: 'private',
  verificationStatus: 'unverified',
  updatedAt: '2026-12-01T18:05',
  ...overrides,
});

describe('space access read from the City record', () => {
  it('reads an unconditional open-at-all-times row as open at all times', () => {
    expect(spaceAccessBasis('Open at all times')).toBe('always_open');
    expect(opensAtAllTimes(resource({ cityHours: 'Open at all times' }))).toBe(true);
  });

  it('refuses to call a space open at all times when the same row states other hours for another area', () => {
    const mixed = 'Ground level arcade space accessible at all times, Sun Terrace open during daylight hours.';
    expect(spaceAccessBasis(mixed)).toBe('partly_always_open');
    expect(opensAtAllTimes(resource({ cityHours: mixed }))).toBe(false);
  });

  it('keeps a withheld-hours note as the record’s own words instead of inventing hours', () => {
    const summary = spaceAccessFor(place(), resource({ cityHours: 'Unknown. Security would not disclose hours.' }));
    expect(summary?.basis).toBe('not_published');
    expect(summary?.hoursText).toBe('Unknown. Security would not disclose hours.');
    expect(summary?.reading).toContain('publishes no hours');
    expect(summary?.reading).toContain('Security would not disclose hours');
  });

  it('treats a partial note as unpublished hours without discarding the hint', () => {
    expect(spaceAccessBasis('Not posted. Closes before 6pm')).toBe('not_published');
  });

  it('records stated hours as recorded hours, not as a live status', () => {
    expect(spaceAccessBasis('8AM - 6PM, M-F')).toBe('stated_hours');
    expect(opensAtAllTimes(resource({ cityHours: '8AM - 6PM, M-F' }))).toBe(false);
  });

  it('claims nothing when the record publishes no hours at all', () => {
    const summary = spaceAccessFor(place(), resource({}));
    expect(summary?.basis).toBe('not_published');
    expect(summary?.reading).toBe('The City record publishes no hours for this space, so Night Map claims none.');
  });

  it('carries the entrance, space type and indoor flag unchanged', () => {
    const summary = spaceAccessFor(
      place(),
      resource({
        cityHours: 'Open at all times',
        entranceDirections: 'Corner of 1st and Howard',
        spaceType: 'Snippet',
        indoor: true,
      }),
    );
    expect(summary).toMatchObject({
      entranceText: 'Corner of 1st and Howard',
      spaceType: 'Snippet',
      indoor: true,
      sourceIds: ['src:sfgov-popos'],
    });
  });

  it('only reports space access for space categories that have a record', () => {
    expect(spaceAccessFor(place({ category: 'water' }), resource())).toBeNull();
    expect(spaceAccessFor(place(), undefined)).toBeNull();
    expect(spaceAccessFor(place({ category: 'passage' }), resource())).not.toBeNull();
  });

  it('agrees with the after-dark map rule about which spaces qualify', () => {
    const baseFilters: Filters = {
      categories: ['popos'], openNow: false, freeOnly: false, verifiedOnly: false,
      maxWalkMinutes: 0, nearTransit: false, accessibleOnly: false, afterDark: true, query: '',
    };
    const view = (details: Record<string, string | boolean | null>) => ({
      place: place(),
      resource: resource(details),
      evidence: {
        tone: 'official' as const, label: 'Officially published', detail: '',
        checkedAt: null, recency: 'unknown' as const, days: null, openNow: null,
        openNote: null, hours: null, hoursNote: null, closingHint: null, canClaimOpen: false,
      },
      distanceMeters: 100,
      walkMinutes: 2,
      isNearTransit: false,
      saved: false,
    });
    const mixed = 'Ground level arcade space accessible at all times, Sun Terrace open during daylight hours.';
    expect(matchesFilters(view({ cityHours: 'Open at all times' }), baseFilters)).toBe(true);
    expect(matchesFilters(view({ cityHours: mixed }), baseFilters)).toBe(false);
    expect(opensAtAllTimes(resource({ cityHours: mixed }))).toBe(false);
  });
});

describe('discovery entry defaults', () => {
  it('starts a public-space note as the matching observation type', () => {
    expect(spaceObservationType('popos')).toBe('popos_observation');
    expect(spaceObservationType('hangout')).toBe('popos_observation');
    expect(spaceObservationType('passage')).toBe('passage_discovery');
    expect(spaceObservationType('pedestrian_connection')).toBe('stairs_ramp_observation');
    expect(spaceObservationType('food')).toBeNull();
  });
});

describe('private field access', () => {
  it('returns the newest note that recorded a status, and ignores unknown ones', () => {
    const notes = [
      observation({ id: 'a', observedAt: '2026-11-02T09:00', accessStatus: 'conditional', confidence: 'corroborated' }),
      observation({ id: 'b', observedAt: '2026-12-04T20:00', accessStatus: 'confirmed_public', confidence: 'documented' }),
      observation({ id: 'c', observedAt: '2026-12-05T08:00', accessStatus: 'unknown' }),
    ];
    expect(latestFieldAccess(notes, 'place:sfgov:popos:test')).toMatchObject({
      status: 'confirmed_public',
      confidence: 'documented',
      observedAt: '2026-12-04T20:00',
    });
  });

  it('returns nothing when the only notes are unknown or belong to another place', () => {
    expect(latestFieldAccess([observation({ accessStatus: 'unknown' })], 'place:sfgov:popos:test')).toBeNull();
    expect(latestFieldAccess([observation({ accessStatus: 'conditional' })], 'place:other')).toBeNull();
  });

  it('never treats a group or public note as private field evidence', () => {
    const shared = observation({ accessStatus: 'confirmed_public', visibility: 'group' });
    expect(latestFieldAccess([shared], 'place:sfgov:popos:test')).toBeNull();
  });

  it('defaults an uncorroborated note to unverified evidence', () => {
    expect(latestFieldAccess([observation({ accessStatus: 'conditional' })], 'place:sfgov:popos:test')?.confidence)
      .toBe('unverified');
  });
});
