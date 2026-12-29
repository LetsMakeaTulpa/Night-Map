#!/usr/bin/env node
/**
 * Markdown freshness block for a GitHub Actions step summary.
 *
 * One line per source, each carrying the age computed from the same module the
 * validator and the interface use. `REGISTRY_CACHE` names how the building
 * registry arrived in this run, so a nightly build cannot silently ship without
 * knowing whether it reused the Sunday copy.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { formatAgeHours, snapshotFreshness } from './lib/snapshot-freshness.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

const REGISTRY_CACHE_NOTES = {
  'full-refresh': 'rebuilt by the full refresh',
  'cold-cache': 'rebuilt because the weekly cache was empty',
  'weekly-cache': 'restored from the weekly cache',
};

const CACHE_NOTE_UNKNOWN = 'cache result unknown (the restore step did not report)';

async function readJson(file) {
  try {
    return JSON.parse(await readFile(path.join(ROOT, file), 'utf8'));
  } catch (error) {
    if (error?.code === 'ENOENT') return null;
    throw error;
  }
}

const now = new Date();
const lines = [];

const bundled = await readJson('src/data/meta.json');
if (bundled) {
  const counts = bundled.counts ?? {};
  lines.push(
    `- Bundled records: ${counts.places ?? '?'} places, ${counts.resources ?? '?'} resources, ${counts.transitStops ?? '?'} transit stops, places read ${bundled.generatedAt ?? 'at an unrecorded time'}`,
  );
} else {
  lines.push('- Bundled records: missing (src/data/meta.json was not generated)');
}

const incidents = await readJson('src/data/incidents-meta.json');
if (incidents) {
  const { checks, warnings } = snapshotFreshness(incidents, now);
  const snapshot = checks.find((check) => check.id === 'snapshot');
  lines.push(
    `- Civic snapshot: ${snapshot ? formatAgeHours(snapshot.ageHours) : 'age unknown'}${snapshot?.level === 'warn' ? ' ⚠ past the freshness limit' : ''}`,
  );
  for (const check of checks.filter((entry) => entry.id !== 'snapshot')) {
    const mark = check.level === 'ok' ? '' : check.level === 'warn' ? ' ⚠' : ' ?';
    lines.push(`  - ${check.id}: ${check.detail}, limit ${check.limitHours}h${mark}`);
  }
  for (const feed of incidents.feeds ?? []) {
    lines.push(`  - ${feed.id}: ${feed.rows ?? '?'} rows, lag "${feed.lag ?? 'unstated'}"`);
  }
  if (warnings.length) lines.push(`- Freshness warnings: ${warnings.length}`);
} else {
  lines.push('- Civic snapshot: missing (src/data/incidents-meta.json was not generated)');
}

const registry = await readJson('src/data/building-registry-meta.json');
if (registry) {
  const counts = registry.counts ?? {};
  const cacheNote =
    REGISTRY_CACHE_NOTES[process.env.REGISTRY_CACHE] ?? CACHE_NOTE_UNKNOWN;
  lines.push(
    `- Building registry: built ${registry.generatedAt ?? 'at an unrecorded time'}, ${counts.dossiers ?? '?'} dossiers, newest record ${registry.newestRecordAt ?? 'unknown'}, ${cacheNote}`,
  );
} else {
  lines.push('- Building registry: missing (public/buildings/registry.json is not in this build)');
}

const registryAge = registry ? formatAgeHours(snapshotFreshness({ generatedAt: registry.generatedAt }, now).checks[0].ageHours) : null;
if (registryAge) lines.push(`  - Registry age: ${registryAge}`);

console.log(lines.join('\n'));
