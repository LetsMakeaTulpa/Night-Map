#!/usr/bin/env node
/**
 * Photo coverage audit.
 *
 * Queries the two keyless public photo sources used by the dossiers (KartaView
 * street-level frames and geotagged Wikimedia Commons files) for every
 * installed place, then writes:
 *   docs/photo-coverage.json  machine-readable per-place results and totals
 *   docs/PHOTO_COVERAGE.md    human-readable coverage report
 *
 * Results are cached in scripts/.cache/photo-coverage.json, so an interrupted
 * run resumes where it stopped and a re-run is cheap. The report always states
 * how many places were actually measured.
 *
 * Usage: node scripts/audit-photo-coverage.mjs [--refresh] [--limit=N] [--max-seconds=N]
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE_PATH = path.join(root, 'scripts/.cache/photo-coverage.json');
const OUT_JSON = path.join(root, 'docs/photo-coverage.json');
const OUT_MD = path.join(root, 'docs/PHOTO_COVERAGE.md');

const CLOSE_MATCH_METRES = 30;
const KARTAVIEW_RADIUS_METRES = 100;
const COMMONS_RADIUS_METRES = 120;
const KARTAVIEW_ENDPOINT = 'https://api.kartaview.org/1.0/list/nearby-photos/';
const COMMONS_ENDPOINT = 'https://commons.wikimedia.org/w/api.php';
const ACCEPTED_MIME = /^image\/(jpeg|png|webp)$/i;

const args = new Map(
  process.argv.slice(2).map((arg) => {
    const [key, value] = arg.replace(/^--/, '').split('=');
    return [key, value ?? 'true'];
  }),
);
const REFRESH = args.has('refresh');
const LIMIT = Number(args.get('limit') ?? Infinity);
const MAX_SECONDS = Number(args.get('max-seconds') ?? Infinity);
const startedAt = Date.now();

function haversineMeters(a, b) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6_371_008.8;
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

async function fetchJson(url, options, timeoutMs = 20_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Commons rate-limits bursts; back off and retry instead of recording a false error. */
async function retryOnRateLimit(task, delaysMs = [4000, 10000, 20000]) {
  let lastError;
  for (let attempt = 0; attempt <= delaysMs.length; attempt += 1) {
    try {
      return await task();
    } catch (err) {
      lastError = err;
      if (!/HTTP 429/.test(err.message) || attempt === delaysMs.length) throw err;
      await sleep(delaysMs[attempt]);
    }
  }
  throw lastError;
}

/** Nearest KartaView street-level frame within the radius. */
async function queryKartaview(center) {
  try {
    const body = new URLSearchParams({
      lat: String(center[1]),
      lng: String(center[0]),
      radius: String(KARTAVIEW_RADIUS_METRES),
      ipp: '6',
    });
    const payload = await fetchJson(
      KARTAVIEW_ENDPOINT,
      { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body },
    );
    if (payload.status?.apiCode !== 600) {
      return { status: 'error', count: 0, nearestMeters: null, error: payload.status?.apiMessage ?? 'unexpected payload' };
    }
    const items = Array.isArray(payload.currentPageItems) ? payload.currentPageItems : [];
    let nearest = null;
    let count = 0;
    for (const item of items) {
      const lat = Number(item.lat);
      const lng = Number(item.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      if (!item.lth_name && !item.th_name) continue;
      count += 1;
      const d = haversineMeters(center, [lng, lat]);
      if (nearest === null || d < nearest) nearest = d;
    }
    return {
      status: count > 0 ? 'ok' : 'empty',
      count,
      nearestMeters: nearest === null ? null : Math.round(nearest * 10) / 10,
      error: null,
    };
  } catch (err) {
    return { status: 'error', count: 0, nearestMeters: null, error: err.message };
  }
}

/** Nearest geotagged Wikimedia Commons raster photo within the radius. */
async function queryCommons(center) {
  try {
    const params = new URLSearchParams({
      action: 'query',
      format: 'json',
      origin: '*',
      generator: 'geosearch',
      ggscoord: `${center[1]}|${center[0]}`,
      ggsradius: String(COMMONS_RADIUS_METRES),
      ggslimit: '10',
      ggsnamespace: '6',
      prop: 'imageinfo|coordinates',
      colimit: 'max',
      iiprop: 'url|extmetadata|mime',
      iiurlwidth: '640',
      iiextmetadatafilter: 'Artist|LicenseShortName|DateTimeOriginal',
    });
    const payload = await retryOnRateLimit(() =>
      fetchJson(`${COMMONS_ENDPOINT}?${params.toString()}`, {
        headers: { Accept: 'application/json', 'User-Agent': 'NightMapPhotoAudit/0.1 (coverage measurement)' },
      }),
    );
    const pages = Object.values(payload.query?.pages ?? {});
    let nearest = null;
    let count = 0;
    let missingCreator = 0;
    let missingLicense = 0;
    for (const page of pages) {
      const info = page.imageinfo?.[0];
      if (!info || !(info.thumburl || info.url)) continue;
      if (info.mime && !ACCEPTED_MIME.test(info.mime)) continue;
      count += 1;
      const meta = info.extmetadata ?? {};
      const artist = String(meta.Artist?.value ?? '').replace(/<[^>]*>/g, '').trim();
      const license = String(meta.LicenseShortName?.value ?? '').trim();
      if (!artist) missingCreator += 1;
      if (!license) missingLicense += 1;
      const point = page.coordinates?.[0];
      if (typeof point?.lat === 'number' && typeof point?.lon === 'number') {
        const d = haversineMeters(center, [point.lon, point.lat]);
        if (nearest === null || d < nearest) nearest = d;
      }
    }
    return {
      status: count > 0 ? 'ok' : 'empty',
      count,
      nearestMeters: nearest === null ? null : Math.round(nearest * 10) / 10,
      missingCreator,
      missingLicense,
      error: null,
    };
  } catch (err) {
    return { status: 'error', count: 0, nearestMeters: null, missingCreator: 0, missingLicense: 0, error: err.message };
  }
}

async function loadPlaces() {
  const places = JSON.parse(await readFile(path.join(root, 'src/data/places.json'), 'utf8'));
  const access = JSON.parse(await readFile(path.join(root, 'src/data/access.json'), 'utf8'));
  const all = [...places, ...(access.places ?? [])];
  return all
    .map((place) => ({ id: place.id, name: place.name, category: place.category, coordinates: place.geometry?.coordinates }))
    .filter((place) => Array.isArray(place.coordinates) && place.coordinates.every(Number.isFinite));
}

async function loadCache() {
  try {
    return JSON.parse(await readFile(CACHE_PATH, 'utf8'));
  } catch {
    return {};
  }
}

function summarize(places, cache) {
  const measured = places.filter((place) => cache[place.id]);
  const totals = {
    installedPlaces: places.length,
    measuredPlaces: measured.length,
    withAnyPhoto: 0,
    withCloseMatch: 0,
    nearbyOnly: 0,
    withNoPhoto: 0,
    kartaview: { placesWithPhoto: 0, empty: 0, errors: 0 },
    wikimediaCommons: { placesWithPhoto: 0, empty: 0, errors: 0, photosSeen: 0, missingCreator: 0, missingLicense: 0 },
  };
  const perCategory = {};
  for (const place of measured) {
    const record = cache[place.id];
    const kv = record.kartaview;
    const wc = record.commons;
    const distances = [kv?.nearestMeters, wc?.nearestMeters].filter((value) => typeof value === 'number');
    const nearest = distances.length ? Math.min(...distances) : null;
    const hasAny = nearest !== null;
    if (hasAny) totals.withAnyPhoto += 1;
    if (nearest !== null && nearest <= CLOSE_MATCH_METRES) totals.withCloseMatch += 1;
    if (hasAny && nearest > CLOSE_MATCH_METRES) totals.nearbyOnly += 1;
    if (!hasAny) totals.withNoPhoto += 1;
    if (kv?.status === 'ok') totals.kartaview.placesWithPhoto += 1;
    else if (kv?.status === 'empty') totals.kartaview.empty += 1;
    else totals.kartaview.errors += 1;
    if (wc?.status === 'ok') totals.wikimediaCommons.placesWithPhoto += 1;
    else if (wc?.status === 'empty') totals.wikimediaCommons.empty += 1;
    else totals.wikimediaCommons.errors += 1;
    totals.wikimediaCommons.photosSeen += wc?.count ?? 0;
    totals.wikimediaCommons.missingCreator += wc?.missingCreator ?? 0;
    totals.wikimediaCommons.missingLicense += wc?.missingLicense ?? 0;

    const bucket = (perCategory[place.category] ??= { total: 0, withAnyPhoto: 0, withCloseMatch: 0, withNoPhoto: 0 });
    bucket.total += 1;
    if (hasAny) bucket.withAnyPhoto += 1;
    if (nearest !== null && nearest <= CLOSE_MATCH_METRES) bucket.withCloseMatch += 1;
    if (!hasAny) bucket.withNoPhoto += 1;
  }
  return { totals, perCategory };
}

function percent(part, whole) {
  if (!whole) return 'n/a';
  return `${((part / whole) * 100).toFixed(1)}%`;
}

function buildMarkdown(places, cache, summary) {
  const { totals, perCategory } = summary;
  const lines = [];
  lines.push('# Photo coverage audit');
  lines.push('');
  lines.push(`Generated: ${new Date().toISOString().slice(0, 10)} by \`node scripts/audit-photo-coverage.mjs\`.`);
  lines.push('');
  lines.push(
    'Sources checked for every installed place: KartaView nearby street-level frames (radius ' +
      `${KARTAVIEW_RADIUS_METRES} m) and geotagged Wikimedia Commons files (radius ${COMMONS_RADIUS_METRES} m). ` +
      `A "close match" means the image was geotagged within ${CLOSE_MATCH_METRES} m of the place; it still does not ` +
      'prove the frame shows that exact property.',
  );
  lines.push('');
  lines.push('## Totals');
  lines.push('');
  lines.push('| Measure | Count | Share of measured |');
  lines.push('| --- | ---: | ---: |');
  lines.push(`| Installed places with usable coordinates | ${totals.installedPlaces} | — |`);
  lines.push(`| Places measured | ${totals.measuredPlaces} | ${percent(totals.measuredPlaces, totals.installedPlaces)} of installed |`);
  lines.push(`| At least one photo (close or nearby) | ${totals.withAnyPhoto} | ${percent(totals.withAnyPhoto, totals.measuredPlaces)} |`);
  lines.push(`| Close match (≤ ${CLOSE_MATCH_METRES} m, any source) | ${totals.withCloseMatch} | ${percent(totals.withCloseMatch, totals.measuredPlaces)} |`);
  lines.push(`| Nearby imagery only (> ${CLOSE_MATCH_METRES} m) | ${totals.nearbyOnly} | ${percent(totals.nearbyOnly, totals.measuredPlaces)} |`);
  lines.push(`| No photo found | ${totals.withNoPhoto} | ${percent(totals.withNoPhoto, totals.measuredPlaces)} |`);
  lines.push('');
  lines.push('## Source distribution');
  lines.push('');
  lines.push('| Source | Places with a photo | Empty | Request errors | Metadata gaps |');
  lines.push('| --- | ---: | ---: | ---: | --- |');
  lines.push(
    `| KartaView | ${totals.kartaview.placesWithPhoto} | ${totals.kartaview.empty} | ${totals.kartaview.errors} | Contributor name is not published for every frame |`,
  );
  lines.push(
    `| Wikimedia Commons | ${totals.wikimediaCommons.placesWithPhoto} | ${totals.wikimediaCommons.empty} | ${totals.wikimediaCommons.errors} | ${totals.wikimediaCommons.missingCreator} of ${totals.wikimediaCommons.photosSeen} files without creator, ${totals.wikimediaCommons.missingLicense} without licence |`,
  );
  lines.push('');
  lines.push('## By category');
  lines.push('');
  lines.push('| Category | Measured | Any photo | Close match | No photo |');
  lines.push('| --- | ---: | ---: | ---: | ---: |');
  for (const [category, bucket] of Object.entries(perCategory).sort((a, b) => b[1].total - a[1].total)) {
    lines.push(`| ${category} | ${bucket.total} | ${bucket.withAnyPhoto} | ${bucket.withCloseMatch} | ${bucket.withNoPhoto} |`);
  }
  lines.push('');
  const missing = places.filter((place) => !cache[place.id]);
  if (missing.length) {
    lines.push('## Not yet measured');
    lines.push('');
    lines.push(
      `${missing.length} installed places have no cached result yet (interrupted run or rate limit). ` +
        'Re-run the script to continue; it resumes from the cache.',
    );
    lines.push('');
  }
  lines.push('## What this audit does not claim');
  lines.push('');
  lines.push('- A photo in range is not proof that the frame shows the selected place.');
  lines.push('- Crowd-sourced coverage changes over time; this is a snapshot.');
  lines.push('- Mapillary is not included because it needs a user-supplied token.');
  lines.push('');
  return lines.join('\n');
}

async function main() {
  const places = await loadPlaces();
  const cache = REFRESH ? {} : await loadCache();
  await mkdir(path.dirname(CACHE_PATH), { recursive: true });
  await mkdir(path.dirname(OUT_JSON), { recursive: true });

  // Resume: missing places and places where either source previously errored.
  const needsWork = (place) => {
    const record = cache[place.id];
    if (REFRESH || !record) return true;
    return record.kartaview?.status === 'error' || record.commons?.status === 'error';
  };
  const todo = places.filter(needsWork).slice(0, LIMIT === Infinity ? undefined : LIMIT);
  let processed = 0;
  let consecutiveErrors = 0;
  let stopReason = null;
  for (const place of todo) {
    if (Date.now() - startedAt > MAX_SECONDS * 1000) {
      stopReason = 'time budget reached';
      break;
    }
    const [kartaview, commons] = await Promise.all([queryKartaview(place.coordinates), queryCommons(place.coordinates)]);
    cache[place.id] = { queriedAt: new Date().toISOString(), kartaview, commons };
    processed += 1;
    if (kartaview.status === 'error' && commons.status === 'error') {
      consecutiveErrors += 1;
      if (consecutiveErrors >= 5) {
        stopReason = 'five places in a row failed both sources; stopped to avoid hammering a rate-limited endpoint';
        break;
      }
    } else {
      consecutiveErrors = 0;
    }
    if (processed % 5 === 0) await writeFile(CACHE_PATH, JSON.stringify(cache, null, 1));
    // Commons geosearch is expensive; one place per ~1.2 s stays inside its limits.
    await sleep(1100);
  }
  await writeFile(CACHE_PATH, JSON.stringify(cache, null, 1));

  const summary = summarize(places, cache);
  await writeFile(
    OUT_JSON,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        closeMatchMetres: CLOSE_MATCH_METRES,
        kartaviewRadiusMetres: KARTAVIEW_RADIUS_METRES,
        commonsRadiusMetres: COMMONS_RADIUS_METRES,
        ...summary,
        places: Object.fromEntries(
          places
            .filter((place) => cache[place.id])
            .map((place) => [place.id, { name: place.name, category: place.category, ...cache[place.id] }]),
        ),
      },
      null,
      1,
    ),
  );
  await writeFile(OUT_MD, buildMarkdown(places, cache, summary));

  console.log(
    `photo audit: measured ${summary.totals.measuredPlaces}/${summary.totals.installedPlaces} places ` +
      `(this run: ${processed}${stopReason ? `, stopped: ${stopReason}` : ''}); ` +
      `any photo ${summary.totals.withAnyPhoto}, close ${summary.totals.withCloseMatch}, ` +
      `nearby-only ${summary.totals.nearbyOnly}, none ${summary.totals.withNoPhoto}`,
  );
}

await main();
