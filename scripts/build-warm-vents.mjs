#!/usr/bin/env node
/**
 * Build src/data/warm-vents.json — Night Map's researched warm-air and steam vent layer.
 *
 * Input:  scripts/inputs/warm-vents.json  (each vent, the sentence it came from, and its placement)
 * Output: src/data/warm-vents.json        (the same records as places and resources)
 *
 * There is no City register of warm vents, so this file is deliberately small and
 * every record carries the evidence that put it here. The build fails rather than
 * guessing: a record with no quote, no reporter, no placement note, a source that
 * is not registered, an enum value the app cannot render, or a coordinate outside
 * the footprint stops the build instead of reaching the map.
 *
 * A record describes a vent, never a person. Nothing here records who stands or
 * sleeps near one, and an OpenStreetMap vent carries no warmth claim at all.
 *
 * Usage: node scripts/build-warm-vents.mjs
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const INPUT = path.join(ROOT, 'scripts/inputs/warm-vents.json');
const OUTPUT = path.join(ROOT, 'src/data/warm-vents.json');
const META = path.join(ROOT, 'src/data/meta.json');

const KINDS = new Map([
  ['steam_manhole', 'Steam from a manhole'],
  ['utility_vent', 'Utility vent in the ground'],
  ['sewer_vent', 'Sewer vent (OSM tag)'],
  ['ventilation_shaft', 'Ventilation shaft (OSM tag)'],
  ['unclassified', 'Unclassified vent'],
]);

const WARMTH = new Map([
  ['steam_reported', 'Steam reported at this location'],
  ['not_assessed', 'Warmth not assessed by the source'],
]);

const readJson = async (file) => JSON.parse(await readFile(file, 'utf8'));

function fail(message) {
  throw new Error(`${message} — fix the record rather than placing the marker by hand`);
}

function checkText(label, value) {
  if (typeof value !== 'string' || value.trim().length < 8) {
    fail(`${label} needs a sentence saying what was reported, not a placeholder`);
  }
}

function precisionFor(placement) {
  if (placement.method === 'geocoded_address') return 'geocoded_address';
  if (placement.element?.startsWith('node/')) return 'osm_node';
  return 'dataset_point';
}

function buildPlace(record) {
  return {
    id: record.id,
    name: record.name,
    category: 'warm_vent',
    geometry: { type: 'Point', coordinates: record.placement.coordinates },
    address: record.address ?? null,
    addressType: record.addressType ?? 'point',
    description: record.description,
    accessibility: {
      status: 'not_documented',
      note: 'Nothing published describes access at this vent, and Night Map does not claim any.',
    },
    sourceIds: [record.sourceId],
    status: 'unknown',
    locationPrecision: precisionFor(record.placement),
    neighborhood: record.neighborhood ?? null,
    createdAt: record.asOf,
    updatedAt: record.asOf,
  };
}

function buildResource(record, source) {
  const reported = record.warmth === 'steam_reported';
  return {
    id: `${record.id}:resource`,
    placeId: record.id,
    name: record.name,
    category: 'warm_vent',
    serviceTypes: ['warm_air_vent'],
    cost: { kind: 'unknown', note: 'A street vent has no price; nothing is being sold here.' },
    eligibility: null,
    intake: null,
    hours: null,
    hoursNote: 'No schedule is published for a street vent, so Night Map states none.',
    availability: {
      status: 'unknown',
      note: reported
        ? 'Steam was reported at this location, not monitored. Nothing tells the app whether it is venting tonight.'
        : 'Warmth is not monitored and the source makes no warmth claim for this vent.',
    },
    officialContact: null,
    sourceIds: [record.sourceId],
    sourceUpdatedAt: record.asOf,
    lastVerifiedAt: null,
    verification: {
      status: reported ? 'community_reported' : 'community_mapped',
      label: reported ? 'Reported in a published account' : 'Mapped in OpenStreetMap',
      note: reported
        ? 'One published account names this vent. Night Map has not confirmed the steam, the position or the current condition in the field.'
        : 'A volunteer-mapped vent with no temperature recorded. Its position and tags are all this record supports.',
    },
    details: {
      ventKind: KINDS.get(record.kind),
      warmthReported: WARMTH.get(record.warmth),
      reportedIn: record.reportedBy,
      reportedOn: record.asOf,
      markerPlacement: record.markerPlacement,
      sourceQuote: record.quote,
    },
    license: source.license,
  };
}

async function main() {
  const input = await readJson(INPUT);
  const meta = await readJson(META);

  const sources = input.sources ?? [];
  const registry = new Map(sources.map((source) => [source.id, source]));
  const [west, south, east, north] = meta.footprint.bbox;
  const seen = new Set();

  const places = [];
  const resources = [];
  const records = [];
  const geocodes = {};

  for (const record of input.records ?? []) {
    if (seen.has(record.id)) fail(`${record.id} appears twice in the input`);
    seen.add(record.id);

    const source = registry.get(record.sourceId);
    if (!source) fail(`${record.id} cites ${record.sourceId}, which is not in this file's source list`);
    if (!KINDS.has(record.kind)) fail(`${record.id} has kind "${record.kind}", which the app cannot render`);
    if (!WARMTH.has(record.warmth)) fail(`${record.id} has warmth "${record.warmth}", which the app cannot render`);

    checkText(`${record.id} quote`, record.quote);
    checkText(`${record.id} reportedBy`, record.reportedBy);
    checkText(`${record.id} markerPlacement`, record.markerPlacement);
    checkText(`${record.id} description`, record.description);

    const placement = record.placement ?? {};
    const [lon, lat] = placement.coordinates ?? [];
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) fail(`${record.id} has no usable coordinates`);
    if (lon < west || lon > east || lat < south || lat > north) {
      fail(
        `${record.id} is at ${lat},${lon}, outside the declared footprint (${meta.footprint.name}). ` +
          'A record outside the footprint belongs in the unplaced notes, not as a marker.',
      );
    }
    if (placement.method === 'geocoded_address' && (!placement.query || !placement.osmMatch)) {
      fail(`${record.id} is geocoded but does not keep the query and the OSM match that placed it`);
    }
    if (placement.method === 'osm_element' && !placement.element) {
      fail(`${record.id} claims to come from an OSM element but does not record which element`);
    }
    if (!['geocoded_address', 'osm_element'].includes(placement.method)) {
      fail(`${record.id} has an unknown placement method "${placement.method}"`);
    }

    places.push(buildPlace(record));
    resources.push(buildResource(record, source));
    records.push({
      id: record.id,
      name: record.name,
      kind: record.kind,
      warmth: record.warmth,
      sourceId: record.sourceId,
      asOf: record.asOf,
      quote: record.quote,
      reportedBy: record.reportedBy,
      markerPlacement: record.markerPlacement,
      placement: { ...placement },
    });
    geocodes[record.id] = {
      method: placement.method,
      query: placement.query ?? placement.reverseQuery ?? null,
      element: placement.element ?? null,
      coordinates: placement.coordinates,
      osmMatch: placement.osmMatch ?? placement.element ?? null,
      displayName: placement.displayName ?? null,
      retrievedAt: placement.retrievedAt ?? input.readOn,
    };
  }

  const output = {
    generatedAt: new Date().toISOString(),
    note:
      `${records.length} warm-air and steam vent records researched by hand. There is no City register of warm vents, ` +
      'so each record names the sentence it came from, the reporter, and how its marker was placed.',
    limitations: input.limitations,
    readOn: input.readOn,
    geocoder: input.geocoder,
    sources,
    records,
    places,
    resources,
    geocodes,
    unplaced: input.unplaced ?? [],
  };

  await writeFile(OUTPUT, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
  const steam = records.filter((record) => record.warmth === 'steam_reported').length;
  console.log(
    `warm-vents.json written: ${places.length} vents (${steam} with a published steam report, ` +
      `${places.length - steam} mapped without a warmth claim), ${output.unplaced.length} documented places left unplaced`,
  );
}

await main();
