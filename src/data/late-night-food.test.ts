import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  formatClock,
  formatDays,
  formatHours,
  touchesLateNight,
  type LateNightFoodFile,
} from './late-night-food';

const file = JSON.parse(
  readFileSync(new URL('../../public/food/late-night.json', import.meta.url), 'utf8'),
) as LateNightFoodFile;

describe('late-night food snapshot', () => {
  it('carries its own source dates and reports the counts it shipped', () => {
    expect(Number.isNaN(Date.parse(file.meta.generatedAt))).toBe(false);
    expect(file.meta.sourceUpdatedAt).not.toBeNull();
    expect(Number.isNaN(Date.parse(String(file.meta.sourceUpdatedAt)))).toBe(false);
    expect(file.meta.datasetId).toBe('jjew-r69b');
    expect(file.meta.lateNightWindow).toBe('22:00–05:00');
    expect(file.meta.counts.venues).toBe(file.venues.length);
    expect(file.meta.note.toLowerCase()).toContain('not live openings');
  });

  it('keeps every spot inside the mapped extract with a late-night window', () => {
    const [west, south, east, north] = file.meta.footprint.bbox;
    const ids = new Set<string>();
    for (const venue of file.venues) {
      expect(ids.has(venue.id)).toBe(false);
      ids.add(venue.id);
      const [lon, lat] = venue.coordinates;
      expect(lon).toBeGreaterThanOrEqual(west);
      expect(lon).toBeLessThanOrEqual(east);
      expect(lat).toBeGreaterThanOrEqual(south);
      expect(lat).toBeLessThanOrEqual(north);
      expect(venue.permit).toMatch(/^\d{2}MFF-/);
      expect(venue.hours.length).toBeGreaterThan(0);
      expect(touchesLateNight(venue.hours)).toBe(true);
    }
  });

  it('only uses real weekday names and clock values it can format', () => {
    for (const venue of file.venues) {
      for (const window of venue.hours) {
        for (const day of window.days) expect(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']).toContain(day);
        expect(formatClock(window.start)).not.toBe(window.start);
        expect(formatClock(window.end)).not.toBe(window.end);
      }
    }
  });
});

describe('late-night food formatting', () => {
  it('reads permit clock values as 12-hour times', () => {
    expect(formatClock('00:00')).toBe('midnight');
    expect(formatClock('24:00')).toBe('midnight');
    expect(formatClock('00:30')).toBe('12:30 AM');
    expect(formatClock('12:00')).toBe('12 PM');
    expect(formatClock('18:15')).toBe('6:15 PM');
    expect(formatClock('22:00')).toBe('10 PM');
  });

  it('groups weekdays into readable runs', () => {
    expect(formatDays(['Sun', 'Sat'])).toBe('Sat–Sun');
    expect(formatDays(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])).toBe('Daily');
    expect(formatDays(['Mon', 'Wed', 'Fri'])).toBe('Mon, Wed, Fri');
  });

  it('leads with the evening window and names midnight rather than 24:00', () => {
    const text = formatHours([
      { days: ['Tue'], start: '00:00', end: '03:00' },
      { days: ['Mon'], start: '12:00', end: '24:00' },
    ]);
    expect(text).toBe('Mon 12 PM–midnight · Tue midnight–3 AM');
  });

  it('treats only a real overlap with 22:00–05:00 as late night', () => {
    expect(touchesLateNight([{ days: ['Mon'], start: '11:00', end: '15:00' }])).toBe(false);
    expect(touchesLateNight([{ days: ['Mon'], start: '10:00', end: '22:00' }])).toBe(false);
    expect(touchesLateNight([{ days: ['Mon'], start: '18:00', end: '23:00' }])).toBe(true);
    expect(touchesLateNight([{ days: ['Mon'], start: '04:00', end: '05:00' }])).toBe(true);
  });
});
