/**
 * Age rules for the published City snapshots.
 *
 * The app answers "how old is this?" from the snapshot metadata, so the build
 * has to apply the same rule or the two disagree. A feed that has stopped
 * arriving, or a metadata block that cannot say when its newest record landed,
 * is reported instead of being treated as current.
 */

/** A committed snapshot this old means the refresh workflow has stopped publishing. */
export const SNAPSHOT_MAX_AGE_HOURS = 36;

/** Per-feed limits. A feed absent here is reported but never warned about. */
export const FEED_MAX_AGE_HOURS = { cases311: 24 };

const HOUR_MS = 3_600_000;

/** Hours between an ISO timestamp and now, or null when the timestamp is unusable. */
export function ageHours(iso, now = new Date()) {
  if (typeof iso !== 'string' || iso.length === 0) return null;
  const at = Date.parse(iso);
  if (!Number.isFinite(at)) return null;
  return Math.max(0, (now.getTime() - at) / HOUR_MS);
}

export function formatAgeHours(hours) {
  if (hours === null) return 'unknown age';
  if (hours < 1) return 'under an hour old';
  if (hours < 48) return `${Math.round(hours)} hours old`;
  return `${Math.round(hours / 24)} days old`;
}

/**
 * Age checks for one snapshot metadata document.
 * `level` is `ok`, `warn` (past its limit) or `unknown` (no usable timestamp).
 */
export function snapshotFreshness(meta, now = new Date()) {
  const checks = [];
  const warnings = [];

  const snapshotAge = ageHours(meta?.generatedAt, now);
  const snapshotLimit = SNAPSHOT_MAX_AGE_HOURS;
  const snapshotLevel =
    snapshotAge === null ? 'unknown' : snapshotAge > snapshotLimit ? 'warn' : 'ok';
  checks.push({
    id: 'snapshot',
    limitHours: snapshotLimit,
    ageHours: snapshotAge,
    level: snapshotLevel,
    detail:
      snapshotAge === null
        ? 'the snapshot does not say when it was generated'
        : `generated ${formatAgeHours(snapshotAge)}`,
  });
  if (snapshotLevel === 'unknown') {
    warnings.push('snapshot: generatedAt is missing or unreadable, so its age cannot be stated');
  } else if (snapshotLevel === 'warn') {
    warnings.push(
      `snapshot: generated ${formatAgeHours(snapshotAge)}, past the ${snapshotLimit}-hour limit; the refresh workflow may not be publishing`,
    );
  }

  const feeds = Array.isArray(meta?.feeds) ? meta.feeds : [];
  for (const feed of feeds) {
    const id = typeof feed?.id === 'string' ? feed.id : 'unnamed feed';
    const limitHours = FEED_MAX_AGE_HOURS[id];
    if (!Number.isFinite(limitHours)) continue;
    const age = ageHours(feed?.newest, now);
    const level = age === null ? 'unknown' : age > limitHours ? 'warn' : 'ok';
    checks.push({
      id,
      limitHours,
      ageHours: age,
      level,
      detail:
        age === null
          ? 'the newest record has no readable timestamp'
          : `newest record ${formatAgeHours(age)}`,
    });
    if (level === 'unknown') {
      warnings.push(`${id}: the newest record has no readable timestamp, so its age cannot be stated`);
    } else if (level === 'warn') {
      warnings.push(
        `${id}: newest record ${formatAgeHours(age)}, past the ${limitHours}-hour limit`,
      );
    }
  }

  return { checks, warnings };
}
