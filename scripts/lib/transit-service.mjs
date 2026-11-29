/**
 * Pure GTFS calendar helpers for the Night Service build.
 *
 * A service date is a San Francisco calendar date, not a UTC one: the night
 * window starts at 22:00 local time and runs into the following morning.
 */

export const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export function gtfsDate(iso) {
  return iso.replace(/-/g, '');
}

/** The calendar date in the feed's local timezone, as YYYY-MM-DD. */
export function localServiceDate(now = new Date(), timeZone = 'America/Los_Angeles') {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const value = (type) => parts.find((part) => part.type === type)?.value;
  return `${value('year')}-${value('month')}-${value('day')}`;
}

/**
 * Today's service date, clamped to the start of the published feed. A build
 * after the feed ends is a hard failure: a stale feed must not look current.
 */
export function serviceDateFor(now, feedStartIso, feedEndIso, timeZone = 'America/Los_Angeles') {
  const today = localServiceDate(now, timeZone);
  const serviceDate = today < feedStartIso ? feedStartIso : today;
  if (serviceDate > feedEndIso) {
    throw new Error(`No service date inside the feed window (${feedStartIso} – ${feedEndIso}).`);
  }
  return serviceDate;
}

export function serviceDayFor(serviceIso) {
  const date = new Date(`${serviceIso}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) throw new Error(`Invalid service date: ${serviceIso}`);
  return WEEKDAYS[date.getUTCDay()];
}

/**
 * Service ids active on a date: the weekday calendar first, then GTFS
 * calendar_dates exceptions (1 adds, 2 removes).
 */
export function activeServiceIdsFor(calendar, exceptions, serviceIso) {
  const stamp = gtfsDate(serviceIso);
  const dayKey = serviceDayFor(serviceIso).toLowerCase();
  const active = new Set();
  for (const row of calendar) {
    if (row[dayKey] === '1' && row.start_date <= stamp && stamp <= row.end_date) {
      active.add(row.service_id);
    }
  }
  for (const row of exceptions) {
    if (row.date !== stamp) continue;
    if (row.exception_type === '1') active.add(row.service_id);
    if (row.exception_type === '2') active.delete(row.service_id);
  }
  return active;
}
