/**
 * Late-night mobile food permits, as a dated public snapshot.
 *
 * The City's Mobile Food Schedule records the days and hours a permit allows a
 * vendor to trade at a spot. That is the unit this file keeps: a permitted
 * window, never a claim that a truck is there tonight, and never a live feed.
 * The file is fetched only when the layer is switched on, and it carries its
 * own source date so the card can say how old the snapshot is.
 *
 * Source: San Francisco Public Works, Mobile Food Schedule (jjew-r69b), the
 * child dataset of Mobile Food Facility Permit (rqzj-sfat), PDDL.
 */
export interface LateNightFoodWindow {
  /** Weekdays the window repeats on, written Mon…Sun. */
  days: string[];
  /** 24-hour clock, "22:00". "24:00" is midnight at the end of that permit day. */
  start: string;
  end: string;
}

export interface LateNightFoodVenue {
  id: string;
  vendor: string;
  address: string;
  /** Free text the City carries about the exact set-up point, when it has one. */
  locationNote: string | null;
  food: string | null;
  permit: string;
  coordinates: [number, number];
  hours: LateNightFoodWindow[];
}

export interface LateNightFoodMeta {
  generatedAt: string;
  generatedBy: string;
  sourceName: string;
  datasetId: string;
  parentDataset: string;
  parentDatasetId: string;
  sourceUrl: string;
  attribution: string;
  license: string | null;
  licenseUrl: string | null;
  sourceUpdatedAt: string | null;
  retrievedAt: string;
  footprint: { name: string; bbox: number[]; note: string };
  lateNightWindow: string;
  windowRule: string;
  counts: {
    sourceRows: number;
    rowsInFootprint: number;
    lateNightRows: number;
    venues: number;
    vendors: number;
  };
  note: string;
}

export interface LateNightFoodFile {
  meta: LateNightFoodMeta;
  venues: LateNightFoodVenue[];
}

export const LATE_NIGHT_FOOD_URL = '/food/late-night.json';

const DAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function isClock(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return false;
  return Number(match[1]) < 25 && Number(match[2]) < 60;
}

function parse(input: unknown): LateNightFoodFile {
  const file = input as Partial<LateNightFoodFile>;
  if (!file || !file.meta || !Array.isArray(file.venues)) {
    throw new Error('unexpected late-night food payload');
  }
  if (!file.meta.generatedAt || Number.isNaN(Date.parse(file.meta.generatedAt))) {
    throw new Error('late-night food payload has no readable source date');
  }
  const venues: LateNightFoodVenue[] = [];
  for (const entry of file.venues) {
    if (
      !entry ||
      typeof entry.id !== 'string' ||
      typeof entry.vendor !== 'string' ||
      typeof entry.address !== 'string' ||
      typeof entry.permit !== 'string' ||
      !Array.isArray(entry.coordinates) ||
      entry.coordinates.length !== 2 ||
      !entry.coordinates.every((value) => Number.isFinite(value)) ||
      !Array.isArray(entry.hours) ||
      entry.hours.length === 0
    ) {
      throw new Error('late-night food payload has an invalid venue');
    }
    for (const window of entry.hours) {
      if (
        !window ||
        !Array.isArray(window.days) ||
        window.days.length === 0 ||
        !window.days.every((day) => DAY_ORDER.includes(day)) ||
        !isClock(window.start) ||
        !isClock(window.end)
      ) {
        throw new Error(`late-night food payload has an invalid permit window for ${entry.vendor}`);
      }
    }
    venues.push({
      id: entry.id,
      vendor: entry.vendor,
      address: entry.address,
      locationNote: typeof entry.locationNote === 'string' ? entry.locationNote : null,
      food: typeof entry.food === 'string' ? entry.food : null,
      permit: entry.permit,
      coordinates: entry.coordinates as [number, number],
      hours: entry.hours,
    });
  }
  return { meta: file.meta as LateNightFoodMeta, venues };
}

let cached: LateNightFoodFile | null = null;
let inflight: Promise<LateNightFoodFile> | null = null;

/** Loads the snapshot once per session; a failed fetch is retried next time. */
export async function loadLateNightFood(): Promise<LateNightFoodFile> {
  if (cached) return cached;
  if (inflight) return inflight;
  inflight = (async () => {
    const response = await fetch(LATE_NIGHT_FOOD_URL);
    if (!response.ok) throw new Error(`HTTP ${response.status} for late-night food permits`);
    const payload = parse(await response.json());
    cached = payload;
    inflight = null;
    return payload;
  })();
  try {
    return await inflight;
  } catch (error) {
    inflight = null;
    throw error;
  }
}

export function cachedLateNightFood(): LateNightFoodFile | null {
  return cached;
}

/** Only for tests: clears the session cache. */
export function resetLateNightFoodCache(): void {
  cached = null;
  inflight = null;
}

function minutesOf(clock: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(clock);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** "22:00" → "10 PM"; "24:00" and "00:00" → "midnight". */
export function formatClock(clock: string): string {
  const total = minutesOf(clock);
  if (total === null) return clock;
  const minutes = ((total % 1440) + 1440) % 1440;
  if (minutes === 0) return 'midnight';
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return mins === 0 ? `${hour12} ${suffix}` : `${hour12}:${String(mins).padStart(2, '0')} ${suffix}`;
}

/** ["Sat", "Sun"] → "Sat–Sun"; seven days → "Daily". */
export function formatDays(days: string[]): string {
  const sorted = DAY_ORDER.filter((day) => days.includes(day));
  if (sorted.length === 0) return 'No days published';
  if (sorted.length === 7) return 'Daily';
  const runs: string[] = [];
  let index = 0;
  while (index < sorted.length) {
    let end = index;
    while (end + 1 < sorted.length && DAY_ORDER.indexOf(sorted[end + 1]) === DAY_ORDER.indexOf(sorted[end]) + 1) {
      end += 1;
    }
    runs.push(end > index ? `${sorted[index]}–${sorted[end]}` : sorted[index]);
    index = end + 1;
  }
  return runs.join(', ');
}

/**
 * One readable line of permitted hours, evening windows first, so the card
 * leads with the part that makes the spot late-night.
 */
export function formatHours(hours: LateNightFoodWindow[]): string {
  return [...hours]
    .sort((a, b) => {
      const offset = (clock: string) => ((minutesOf(clock) ?? 0) + 720) % 1440;
      return offset(a.start) - offset(b.start);
    })
    .map((window) => `${formatDays(window.days)} ${formatClock(window.start)}–${formatClock(window.end)}`)
    .join(' · ');
}

/** True when any permitted window overlaps 22:00–05:00. */
export function touchesLateNight(hours: LateNightFoodWindow[]): boolean {
  return hours.some((window) => {
    const start = minutesOf(window.start);
    const end = minutesOf(window.end);
    if (start === null || end === null) return false;
    const closes = end === 0 ? 1440 : end;
    return closes > 22 * 60 || start < 5 * 60;
  });
}
