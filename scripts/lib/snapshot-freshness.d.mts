/**
 * Types for snapshot-freshness.mjs, so the TypeScript tests can assert the same
 * age rules the validation script and the workflow summary use.
 */
export type FreshnessLevel = 'ok' | 'warn' | 'unknown';

export interface FreshnessCheck {
  id: string;
  limitHours: number;
  ageHours: number | null;
  level: FreshnessLevel;
  detail: string;
}

export interface SnapshotFreshness {
  checks: FreshnessCheck[];
  warnings: string[];
}

export interface SnapshotFeedMeta {
  id?: string;
  newest?: string | null;
  [key: string]: unknown;
}

export interface SnapshotMeta {
  generatedAt?: string | null;
  feeds?: SnapshotFeedMeta[];
  [key: string]: unknown;
}

export declare const SNAPSHOT_MAX_AGE_HOURS: number;
export declare const FEED_MAX_AGE_HOURS: Record<string, number>;

export declare function ageHours(iso: unknown, now?: Date): number | null;
export declare function formatAgeHours(hours: number | null): string;
export declare function snapshotFreshness(meta: SnapshotMeta | null | undefined, now?: Date): SnapshotFreshness;
