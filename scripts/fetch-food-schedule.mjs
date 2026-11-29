#!/usr/bin/env node
/**
 * Build the late-night mobile food snapshot.
 *
 * Source: San Francisco Public Works' Mobile Food Schedule (jjew-r69b), the
 * child dataset of Mobile Food Facility Permit (rqzj-sfat). Each row is one
 * permitted day, start time, end time and location for a vendor. The schedule
 * is what the permit allows, not a report that the vendor opened.
 *
 * The app keeps only rows inside its mapped extract whose permitted window
 * overlaps the same 22:00–05:00 night window the overnight transit layer uses.
 * Rows are grouped into one marker per permitted spot, so a vendor with two
 * pitches gets two markers and one vendor with a split shift stays one marker.
 *
 * Output: public/food/late-night.json
 *
 * Usage: node scripts/fetch-food-schedule.mjs [--refresh]
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const CACHE = path.join(ROOT, 'scripts', '.cache');
const OUT = path.join(ROOT, 'public', 'food', 'late-night.json');
const BASE = 'https://data.sf.gov';
const DATASET = 'jjew-r69b';
const PARENT_DATASET = 'rqzj-sfat';
const BBOX = { south: 37.7585, west: -122.4275, north: 37.7975, east: -122.3905 };
/** Matches the overnight transit window: late night starts at 22:00 and ends at 05:00. */
const LATE_START_MINUTES = 22 * 60;
const LATE_END_MINUTES = 5 * 60;
const PAGE = 1000;

await mkdir(CACHE, { recursive: true });
await mkdir(path.dirname(OUT), { recursive: true });

const refresh = process.argv.includes('--refresh');
if (refresh) console.log('refresh requested: bypassing cached source responses');

async function getJson(url, cacheName) {
  const file = path.join(CACHE, cacheName);
  if (!refresh) {
    try {
      return JSON.parse(await readFile(file, 'utf8'));
    } catch {
      /* fall through to network */
    }
  }
  console.log(`fetch ${url}`);
  const res = await fetch(url, { signal: AbortSignal.timeout(90_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const json = await res.json();
  await writeFile(file, JSON.stringify(json));
  return json;
}

function minutes(clock) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(clock ?? '');
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/**
 * A permitted window overlaps 22:00–05:00 when it ends after 22:00 or starts
 * before 05:00. "24:00" is midnight at the end of the permit's day, so it is
 * read as 1440 rather than as the start of the next day.
 */
function overlapsLateNight(row) {
  const start = minutes(row.start24);
  const end = minutes(row.end24);
  if (start === null || end === null) return false;
  const closes = end === 0 ? 1440 : end;
  return closes > LATE_START_MINUTES || start < LATE_END_MINUTES;
}

function insideFootprint(row) {
  const lat = Number(row.latitude);
  const lon = Number(row.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
  return lat >= BBOX.south && lat <= BBOX.north && lon >= BBOX.west && lon <= BBOX.east;
}

const DAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const meta = await getJson(`${BASE}/api/views/${DATASET}.json`, `meta-${DATASET}.json`);

const rows = [];
for (let offset = 0; ; offset += PAGE) {
  const url = `${BASE}/resource/${DATASET}.json?$limit=${PAGE}&$offset=${offset}&$order=scheduleid`;
  const page = await getJson(url, `sfgov-food-schedule-${offset}.json`);
  rows.push(...page);
  if (page.length < PAGE) break;
}
console.log(`schedule rows: ${rows.length}`);

const inFootprint = rows.filter(insideFootprint);
const lateRows = inFootprint.filter(overlapsLateNight);
console.log(`inside footprint: ${inFootprint.length}; late-night rows: ${lateRows.length}`);

const venues = new Map();
for (const row of lateRows) {
  if (!row.applicant || !row.location || !row.permit) continue;
  const key = `${row.locationid ?? row.cnn ?? row.location}::${row.permit}`;
  let venue = venues.get(key);
  if (!venue) {
    venue = {
      id: `mff:${row.locationid ?? row.cnn ?? row.permit}:${row.permit}`,
      vendor: row.applicant,
      address: row.location,
      locationNote: row.locationdesc || null,
      food: row.optionaltext || null,
      permit: row.permit,
      coordinates: [Number(row.longitude), Number(row.latitude)],
      windows: new Map(),
    };
    venues.set(key, venue);
  }
  const timeKey = `${row.start24}-${row.end24}`;
  let window = venue.windows.get(timeKey);
  if (!window) {
    window = { days: new Set(), start: row.start24, end: row.end24 };
    venue.windows.set(timeKey, window);
  }
  if (row.dayofweekstr) window.days.add(row.dayofweekstr.slice(0, 3));
}

const output = [...venues.values()]
  .map((venue) => ({
    id: venue.id,
    vendor: venue.vendor,
    address: venue.address,
    locationNote: venue.locationNote,
    food: venue.food ? venue.food.slice(0, 240) : null,
    permit: venue.permit,
    coordinates: venue.coordinates,
    hours: [...venue.windows.values()]
      .map((window) => ({
        days: [...window.days].sort((a, b) => DAY_ORDER.indexOf(a) - DAY_ORDER.indexOf(b)),
        start: window.start,
        end: window.end,
      }))
      .filter((window) => window.days.length > 0)
      .sort((a, b) => minutes(a.start) - minutes(b.start)),
  }))
  .filter((venue) => venue.hours.length > 0)
  .sort((a, b) => a.vendor.localeCompare(b.vendor) || a.address.localeCompare(b.address));

const sourceUpdated = meta.rowsUpdatedAt ? new Date(meta.rowsUpdatedAt * 1000).toISOString() : null;
const generatedAt = new Date().toISOString();

const payload = {
  meta: {
    generatedAt,
    generatedBy: 'node scripts/fetch-food-schedule.mjs',
    sourceName: meta.name ?? 'Mobile Food Schedule',
    datasetId: DATASET,
    parentDataset: 'Mobile Food Facility Permit',
    parentDatasetId: PARENT_DATASET,
    sourceUrl: `${BASE}/d/${DATASET}`,
    attribution: meta.attribution ?? 'San Francisco Public Works',
    license: meta.license?.name ?? null,
    licenseUrl: meta.license?.termsLink ?? null,
    sourceUpdatedAt: sourceUpdated,
    retrievedAt: generatedAt,
    footprint: {
      name: 'Downtown · SoMa · Tenderloin',
      bbox: [BBOX.west, BBOX.south, BBOX.east, BBOX.north],
      note: 'The late-night layer covers only the mapped extract. A vendor outside it is absent, not closed.',
    },
    lateNightWindow: '22:00–05:00',
    windowRule:
      'A permitted schedule window is kept when it ends after 22:00 or starts before 05:00. "24:00" is read as midnight at the end of that permit day.',
    counts: {
      sourceRows: rows.length,
      rowsInFootprint: inFootprint.length,
      lateNightRows: lateRows.length,
      venues: output.length,
      vendors: new Set(output.map((venue) => venue.vendor)).size,
    },
    note:
      'Permitted hours, not live openings. The City publishes the schedule a permit allows at a spot; it does not confirm the vendor set up, is trading, or still holds a current permit.',
  },
  venues: output,
};

await writeFile(OUT, `${JSON.stringify(payload, null, 1)}\n`);
console.log(
  `wrote ${OUT}: ${output.length} spots, ${payload.meta.counts.vendors} vendors, ` +
    `${payload.meta.counts.lateNightRows} permitted windows (source updated ${sourceUpdated?.slice(0, 10)})`,
);
