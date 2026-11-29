import { describe, expect, it } from 'vitest';
import {
  activeServiceIdsFor,
  localServiceDate,
  serviceDateFor,
  serviceDayFor,
} from '../../scripts/lib/transit-service.mjs';

const calendar = [
  {
    service_id: 'weekday',
    monday: '1',
    tuesday: '1',
    wednesday: '1',
    thursday: '1',
    friday: '1',
    saturday: '0',
    sunday: '0',
    start_date: '20260101',
    end_date: '20261231',
  },
  {
    service_id: 'weekend',
    monday: '0',
    tuesday: '0',
    wednesday: '0',
    thursday: '0',
    friday: '0',
    saturday: '1',
    sunday: '1',
    start_date: '20260101',
    end_date: '20261231',
  },
];

describe('Night Service service dates', () => {
  it('uses the actual weekday or weekend calendar instead of a fixed Wednesday', () => {
    expect([...activeServiceIdsFor(calendar, [], '2026-11-24')]).toEqual(['weekday']);
    expect([...activeServiceIdsFor(calendar, [], '2026-11-28')]).toEqual(['weekend']);
    expect(serviceDayFor('2026-11-24')).toBe('Tuesday');
    expect(serviceDayFor('2026-11-28')).toBe('Saturday');
  });

  it('applies calendar_dates additions and removals', () => {
    const exceptions = [
      { service_id: 'weekday', date: '20261126', exception_type: '2' },
      { service_id: 'weekend', date: '20261126', exception_type: '1' },
    ];
    // Thanksgiving Thursday: the weekday service is removed and the weekend
    // service is added by the feed's own calendar exception.
    expect([...activeServiceIdsFor(calendar, exceptions, '2026-11-26')]).toEqual(['weekend']);
  });

  it('selects the San Francisco calendar date, not the UTC date', () => {
    expect(localServiceDate(new Date('2026-11-25T05:30:00Z'))).toBe('2026-11-24');
    expect(localServiceDate(new Date('2026-11-25T08:30:00Z'))).toBe('2026-11-25');
    expect(serviceDateFor(new Date('2026-11-25T05:30:00Z'), '2026-08-29', '2027-01-15')).toBe(
      '2026-11-24',
    );
  });

  it('clamps to the feed start and refuses a date after the feed ends', () => {
    expect(serviceDateFor(new Date('2026-08-01T20:00:00Z'), '2026-08-29', '2027-01-15')).toBe(
      '2026-08-29',
    );
    expect(() =>
      serviceDateFor(new Date('2027-02-01T20:00:00Z'), '2026-08-29', '2027-01-15'),
    ).toThrow(/No service date inside the feed window/);
  });
});
