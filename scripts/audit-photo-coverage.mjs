#!/usr/bin/env node
/**
 * Photo coverage audit for installed locations.
 *
 * Queries the same two public sources the dossier uses — KartaView nearby-photos
 * and Wikimedia Commons geosearch — and records what actually exists at each
 * location's coordinates. It does not claim a photo shows a specific building:
 * a geotag within 25 m is recorded as `geotagWithin25m`, which is a location
 * match, not visual confirmation.
 *
 * Outputs:
 *   docs/photo-coverage.json
 *   docs/PHOTO_COVERAGE.md
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const KARTAVIEW_ENDPOINT = 'https://api.kartaview.org/1.0/list/nearby-photos/';
const KARTAVIEW_RADIUS_METRES = 100;
const COMMONS_ENDPOINT = 'https://commons.wikimedia.org/w/api.php';
const COMMONS_RADIUS_METRES = 120;
const AT_COORDINATES_METRES = 25;
const TIMEOUT_MS = 15_000;

const args = process.argv.slice(2);
const includeBuildings = args.includes('--buildings');
const limitArg = args.indexOf('--limit');
const limit = limitArg >= 0 ? Number(args[limitArg + 1]) : Infinity;
const concurrencyArg = args.indexOf('--concurrency');
const concurrency = Math.max(1, Number(concurrencyArg >= 0 ? args[concurrencyArg + 1] : 2) || 2);

function readJson(relative) {
  return JSON.parse(fs.readFileSync(path.join(root, relative), 'utf8'));
}

function haversineMeters(a, b) {
  const toRad = (value) => (value * Math.PI) / 180;
  const R = 6_371_000;
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function clean(value) {
  if (!value) return null;
  const text = String(value)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text || null;
}

async function fetchJson(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: { Accept: 'application/json', ...(options.headers ?? {}) },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function queryKartaview(coordinates) {
  const body = new URLSearchParams({
    lat: String(coordinates[1]),
    lng: String(coordinates[0]),
    radius: String(KARTAVIEW_RADIUS_METRES),
    ipp: '12',
  });
  const payload = await fetchJson(KARTAVIEW_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (payload.status?.apiCode !== 600) {
    throw new Error(payload.status?.apiMessage ?? 'unexpected KartaView payload');
  }
  const items = Array.isArray(payload.currentPageItems) ? payload.currentPageItems : [];
  return items
    .map((item) => {
      const lat = Number(item.lat);
      const lng = Number(item.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
      return {
        source: 'kartaview',
        distanceMeters: Math.round(haversineMeters(coordinates, [lng, lat]) * 10) / 10,
        author: clean(item.username),
        license: 'CC BY-SA (KartaView terms)',
        capturedAt: item.shot_date ? clean(item.shot_date) : null,
      };
    })
    .filter(Boolean);
}

async function queryCommons(coordinates) {
  const params = new URLSearchParams({
    action: 'query',
    generator: 'geosearch',
    ggscoord: `${coordinates[1]}|${coordinates[0]}`,
    ggsradius: String(COMMONS_RADIUS_METRES),
    ggslimit: '12',
    ggsnamespace: '6',
    prop: 'coordinates|imageinfo',
    iiprop: 'url|extmetadata|size|mime',
    iiurlwidth: '800',
    format: 'json',
    origin: '*',
  });
  const payload = await fetchJson(`${COMMONS_ENDPOINT}?${params.toString()}`, {
    headers: { 'User-Agent': 'NightMapPhotoAudit/0.1 (https://github.com/LetsMakeaTulpa/Night-Map)' },
  });
  if (payload.error) throw new Error(payload.error.info ?? 'Commons API error');
  const pages = Object.values(payload.query?.pages ?? {});
  const photos = [];
  let skippedNoLicense = 0;
  for (const page of pages) {
    const info = page.imageinfo?.[0];
    const point = page.coordinates?.[0];
    if (!info || !point || !page.title) continue;
    if (typeof point.lat !== 'number' || typeof point.lon !== 'number') continue;
    if (info.mime && !/^image\/(jpeg|png|webp|gif)$/i.test(info.mime)) continue;
    if (!(info.thumburl || info.url) || !info.descriptionurl) continue;
    const meta = info.extmetadata ?? {};
    const license = clean(meta.LicenseShortName?.value);
    if (!license) {
      skippedNoLicense += 1;
      continue;
    }
    photos.push({
      source: 'wikimedia_commons',
      distanceMeters: Math.round(haversineMeters(coordinates, [point.lon, point.lat]) * 10) / 10,
      author: clean(meta.Artist?.value),
      license,
      capturedAt: clean(meta.DateTimeOriginal?.value),
    });
  }
  return { photos, skippedNoLicense };
}

function installedLocations() {
  const places = readJson('src/data/places.json');
  const access = readJson('src/data/access.json');
  const seen = new Set();
  const locations = [];
  for (const place of [...places, ...(access.places ?? [])]) {
    if (seen.has(place.id)) continue;
    seen.add(place.id);
    const coordinates = place.geometry?.coordinates;
    if (!Array.isArray(coordinates) || coordinates.length < 2) continue;
    if (!coordinates.every(Number.isFinite)) continue;
    locations.push({
      id: place.id,
      kind: 'place',
      name: place.name,
      category: place.category ?? null,
      coordinates,
    });
  }
  if (includeBuildings) {
    const registry = readJson('public/buildings/registry.json');
    for (const dossier of registry.dossiers ?? []) {
      if (!dossier.coordinates) continue;
      locations.push({
        id: dossier.id,
        kind: 'building',
        name: dossier.address,
        category: dossier.status ?? null,
        coordinates: dossier.coordinates,
      });
    }
  }
  return locations.slice(0, Number.isFinite(limit) ? limit : undefined);
}

async function auditLocation(location) {
  const failures = [];
  let kv = [];
  let wm = { photos: [], skippedNoLicense: 0 };
  try {
    kv = await queryKartaview(location.coordinates);
  } catch (error) {
    failures.push({ source: 'kartaview', error: error.name === 'AbortError' ? 'timed out' : String(error.message ?? error) });
  }
  try {
    wm = await queryCommons(location.coordinates);
  } catch (error) {
    failures.push({ source: 'wikimedia_commons', error: error.name === 'AbortError' ? 'timed out' : String(error.message ?? error) });
  }
  const photos = [...kv, ...wm.photos].sort((a, b) => a.distanceMeters - b.distanceMeters);
  return {
    id: location.id,
    kind: location.kind,
    name: location.name,
    category: location.category,
    coordinates: location.coordinates,
    photos,
    skippedNoLicense: wm.skippedNoLicense,
    failures,
  };
}

async function mapPool(items, worker, size) {
  const results = new Array(items.length);
  let next = 0;
  async function run() {
    while (true) {
      const index = next++;
      if (index >= items.length) return;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, () => run()));
  return results;
}

function percent(part, total) {
  if (!total) return 0;
  return Math.round((part / total) * 1000) / 10;
}

async function main() {
  const locations = installedLocations();
  console.log(`Auditing photo coverage for ${locations.length} locations (concurrency ${concurrency})…`);
  const results = await mapPool(
    locations,
    async (location, index) => {
      if ((index + 1) % 20 === 0 || index === 0) {
        console.log(`  ${index + 1}/${locations.length} ${location.name}`);
      }
      return auditLocation(location);
    },
    concurrency,
  );

  const total = results.length;
  let withAny = 0;
  let withAtCoordinates = 0;
  let withOnlyNearby = 0;
  let without = 0;
  let photosFound = 0;
  let missingAuthor = 0;
  let missingLicense = 0;
  let missingCaptureDate = 0;
  let skippedNoLicense = 0;
  const sourceDistribution = { kartaview: 0, wikimedia_commons: 0 };
  const failures = [];
  const perLocation = [];

  for (const result of results) {
    const photos = result.photos;
    photosFound += photos.length;
    for (const photo of photos) {
      sourceDistribution[photo.source] += 1;
      if (!photo.author) missingAuthor += 1;
      if (!photo.license) missingLicense += 1;
      if (!photo.capturedAt) missingCaptureDate += 1;
    }
    skippedNoLicense += result.skippedNoLicense;
    for (const failure of result.failures) {
      failures.push({ id: result.id, name: result.name, ...failure });
    }
    const hasAt = photos.some((photo) => photo.distanceMeters <= AT_COORDINATES_METRES);
    const hasAny = photos.length > 0;
    if (hasAny) withAny += 1;
    if (hasAt) withAtCoordinates += 1;
    if (hasAny && !hasAt) withOnlyNearby += 1;
    if (!hasAny) without += 1;
    perLocation.push({
      id: result.id,
      kind: result.kind,
      name: result.name,
      category: result.category,
      photoCount: photos.length,
      nearestMeters: photos.length ? photos[0].distanceMeters : null,
      geotagWithin25m: hasAt,
      sources: [...new Set(photos.map((photo) => photo.source))],
      missingAuthor: photos.filter((photo) => !photo.author).length,
      missingCaptureDate: photos.filter((photo) => !photo.capturedAt).length,
      skippedNoLicense: result.skippedNoLicense,
      failures: result.failures,
    });
  }

  const report = {
    generatedAt: new Date().toISOString(),
    method: {
      kartaviewRadiusMetres: KARTAVIEW_RADIUS_METRES,
      wikimediaCommonsRadiusMetres: COMMONS_RADIUS_METRES,
      atCoordinatesThresholdMetres: AT_COORDINATES_METRES,
      matchNote:
        'geotagWithin25m means an image geotag is within 25 m of the location. It is a location match, not verified confirmation that the photo shows the exact place.',
      sources: [
        'KartaView public nearby-photos API (crowd-sourced street-level images)',
        'Wikimedia Commons MediaWiki geosearch API (geotagged files with a stated licence)',
      ],
      exclusions: [
        'Wikimedia Commons files with no stated licence are counted but not shown',
        'Non-image files and SVG files are excluded',
        'Unlocated records (no coordinates) are not part of this audit',
      ],
    },
    totals: {
      locations: total,
      withAnyImage: withAny,
      withGeotagWithin25m: withAtCoordinates,
      withOnlyNearbyImagery: withOnlyNearby,
      withoutImagery: without,
      percentWithAnyImage: percent(withAny, total),
      percentWithGeotagWithin25m: percent(withAtCoordinates, total),
      percentWithOnlyNearbyImagery: percent(withOnlyNearby, total),
      percentWithoutImagery: percent(without, total),
      photosFound,
      sourceDistribution,
      missingAuthor,
      missingLicense,
      missingCaptureDate,
      commonsSkippedNoLicense: skippedNoLicense,
      locationsWithFailures: new Set(failures.map((failure) => failure.id)).size,
    },
    failures,
    locations: perLocation,
  };

  fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
  fs.writeFileSync(path.join(root, 'docs/photo-coverage.json'), `${JSON.stringify(report, null, 2)}\n`);

  const lines = [
    '# Photo coverage audit',
    '',
    `Generated ${report.generatedAt} by \`npm run data:photo-coverage\` for ${total} installed locations.`,
    '',
    '**What "at this point" means here:** the photo geotag is within 25 m of the location. It is a',
    'location match, not visual confirmation that the photo shows the exact building or place. No',
    'source can prove that automatically, and the app never labels a photo as an exact photograph.',
    '',
    '## Coverage',
    '',
    '| Measure | Locations | Share |',
    '| --- | ---: | ---: |',
    `| Any public image within the search radius | ${withAny} | ${report.totals.percentWithAnyImage}% |`,
    `| At least one geotag within 25 m | ${withAtCoordinates} | ${report.totals.percentWithGeotagWithin25m}% |`,
    `| Only nearby imagery (none within 25 m) | ${withOnlyNearby} | ${report.totals.percentWithOnlyNearbyImagery}% |`,
    `| No imagery found | ${without} | ${report.totals.percentWithoutImagery}% |`,
    '',
    `Search radius: KartaView ${KARTAVIEW_RADIUS_METRES} m, Wikimedia Commons ${COMMONS_RADIUS_METRES} m.`,
    `Locations with a failed source request: ${report.totals.locationsWithFailures}.`,
    '',
    '## Sources and metadata',
    '',
    '| Measure | Count |',
    '| --- | ---: |',
    `| Images found | ${photosFound} |`,
    `| KartaView images | ${sourceDistribution.kartaview} |`,
    `| Wikimedia Commons images | ${sourceDistribution.wikimedia_commons} |`,
    `| Images with no author stated | ${missingAuthor} |`,
    `| Images with no licence stated | ${missingLicense} |`,
    `| Images with no capture date stated | ${missingCaptureDate} |`,
    `| Commons files skipped for missing licence | ${skippedNoLicense} |`,
    '',
    '## Limits',
    '',
    '- Coverage is crowd-sourced and uneven; a missing photo is not evidence that a place is gone.',
    '- A geotag can be misplaced, and a frame can show a neighbouring frontage or a different year.',
    '- Wikimedia Commons search is limited to geotagged files in the File namespace.',
    '- This audit measures image existence, not whether a photo is useful or current.',
    '',
  ];
  if (failures.length) {
    lines.push('## Failed requests', '');
    for (const failure of failures.slice(0, 40)) {
      lines.push(`- ${failure.name} (\`${failure.id}\`) — ${failure.source}: ${failure.error}`);
    }
    if (failures.length > 40) lines.push(`- …and ${failures.length - 40} more in \`docs/photo-coverage.json\`.`);
    lines.push('');
  }
  fs.writeFileSync(path.join(root, 'docs/PHOTO_COVERAGE.md'), lines.join('\n'));

  console.log(
    `\nCoverage: ${withAny}/${total} (${report.totals.percentWithAnyImage}%) with any photo; ` +
      `${withAtCoordinates}/${total} (${report.totals.percentWithGeotagWithin25m}%) with a geotag within 25 m; ` +
      `${without}/${total} without imagery.`,
  );
  console.log(`Images: ${photosFound} (KartaView ${sourceDistribution.kartaview}, Commons ${sourceDistribution.wikimedia_commons}). Failed requests: ${failures.length}.`);
  console.log('Wrote docs/photo-coverage.json and docs/PHOTO_COVERAGE.md');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
