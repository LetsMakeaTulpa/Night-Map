/** Types for transit-service.mjs, shared by the build and the data tests. */

export const WEEKDAYS: string[];

export interface CalendarRow {
  service_id: string;
  monday: string;
  tuesday: string;
  wednesday: string;
  thursday: string;
  friday: string;
  saturday: string;
  sunday: string;
  start_date: string;
  end_date: string;
}

export interface CalendarDateRow {
  service_id: string;
  date: string;
  exception_type: string;
}

export function gtfsDate(iso: string): string;

export function localServiceDate(now?: Date, timeZone?: string): string;

export function serviceDateFor(
  now: Date,
  feedStartIso: string,
  feedEndIso: string,
  timeZone?: string,
): string;

export function serviceDayFor(serviceIso: string): string;

export function activeServiceIdsFor(
  calendar: readonly CalendarRow[],
  exceptions: readonly CalendarDateRow[],
  serviceIso: string,
): Set<string>;
