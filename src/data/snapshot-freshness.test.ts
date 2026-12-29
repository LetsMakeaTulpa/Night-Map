import { describe, expect, it } from 'vitest';
import {
  FEED_MAX_AGE_HOURS,
  SNAPSHOT_MAX_AGE_HOURS,
  ageHours,
  formatAgeHours,
  snapshotFreshness,
} from '../../scripts/lib/snapshot-freshness.mjs';
import meta from './incidents-meta.json';

// The interface tells a reader how old a snapshot is, so the same rule has to
// hold in the build. These tests pin the rule rather than a particular date.
const now = new Date('2026-05-01T12:00:00.000Z');

describe('ageHours', () => {
  it('measures whole and fractional hours since a timestamp', () => {
    expect(ageHours('2026-05-01T09:00:00.000Z', now)).toBe(3);
    expect(ageHours('2026-05-01T11:15:00.000Z', now)).toBe(0.75);
  });

  it('treats a future timestamp as age zero rather than a negative age', () => {
    expect(ageHours('2026-05-02T12:00:00.000Z', now)).toBe(0);
  });

  it('returns null when the timestamp is missing or unreadable', () => {
    expect(ageHours(null, now)).toBeNull();
    expect(ageHours('', now)).toBeNull();
    expect(ageHours('not a date', now)).toBeNull();
  });
});

describe('formatAgeHours', () => {
  it('stays readable at hour and day scales', () => {
    expect(formatAgeHours(null)).toBe('unknown age');
    expect(formatAgeHours(0.4)).toBe('under an hour old');
    expect(formatAgeHours(9)).toBe('9 hours old');
    expect(formatAgeHours(72)).toBe('3 days old');
  });
});

describe('snapshotFreshness', () => {
  it('passes a snapshot whose newest 311 record is inside the limit', () => {
    const result = snapshotFreshness(
      {
        generatedAt: '2026-05-01T06:00:00.000Z',
        feeds: [{ id: 'cases311', newest: '2026-05-01T00:00:00.000Z' }],
      },
      now,
    );
    expect(result.warnings).toEqual([]);
    expect(result.checks.map((check) => check.level)).toEqual(['ok', 'ok']);
  });

  it('warns when the newest 311 record passes its limit', () => {
    const result = snapshotFreshness(
      {
        generatedAt: '2026-05-01T06:00:00.000Z',
        feeds: [{ id: 'cases311', newest: '2026-04-29T00:00:00.000Z' }],
      },
      now,
    );
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toContain('cases311');
    expect(result.checks[1].level).toBe('warn');
    expect(result.checks[1].limitHours).toBe(FEED_MAX_AGE_HOURS.cases311);
  });

  it('warns when the snapshot itself has stopped being regenerated', () => {
    const result = snapshotFreshness(
      { generatedAt: '2026-04-25T00:00:00.000Z', feeds: [] },
      now,
    );
    expect(result.checks[0].level).toBe('warn');
    expect(result.checks[0].limitHours).toBe(SNAPSHOT_MAX_AGE_HOURS);
    expect(result.warnings[0]).toContain('refresh workflow');
  });

  it('reports an unreadable age instead of assuming the data is current', () => {
    const result = snapshotFreshness(
      { generatedAt: null, feeds: [{ id: 'cases311', newest: null }] },
      now,
    );
    expect(result.checks.every((check) => check.level === 'unknown')).toBe(true);
    expect(result.warnings).toHaveLength(2);
  });

  it('ignores feeds that publish no age limit', () => {
    const result = snapshotFreshness(
      {
        generatedAt: '2026-05-01T06:00:00.000Z',
        feeds: [{ id: 'calls', newest: '2026-01-01T00:00:00.000Z' }],
      },
      now,
    );
    expect(result.checks.map((check) => check.id)).toEqual(['snapshot']);
    expect(result.warnings).toEqual([]);
  });

  it('holds for the committed snapshot metadata', () => {
    const result = snapshotFreshness(meta, new Date(meta.generatedAt));
    for (const check of result.checks) expect(check.level).not.toBe('unknown');
  });
});
