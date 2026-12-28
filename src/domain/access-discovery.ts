import type { CategoryId, Observation, ObservationAccess, ObservationType, Place, Resource } from './types';

/**
 * Grounded public-space access for the discovery slice.
 *
 * A City POPOS row states hours, an entrance and a space type in free text. This
 * module reads only what that text actually says, keeps the City's own words
 * unchanged, and records what the record does and does not justify. "Open at all
 * times" is a claim about the whole space only when the same record does not go
 * on to describe a second area with its own hours — one POPOS row in this
 * release does exactly that, so the shared after-dark rule and the inspector both
 * read it through `opensAtAllTimes` rather than a bare regular expression.
 *
 * Nothing here infers access from vacancy, an open door or the absence of staff.
 */

export const SPACE_CATEGORIES: readonly CategoryId[] = ['popos', 'passage', 'hangout'];

export type SpaceAccessBasis = 'always_open' | 'partly_always_open' | 'stated_hours' | 'not_published';

export interface SpaceAccessSummary {
  basis: SpaceAccessBasis;
  /** The City's own hours text, unchanged, or null when it published none. */
  hoursText: string | null;
  /** The City's entrance note, unchanged, or null when it published none. */
  entranceText: string | null;
  spaceType: string | null;
  indoor: boolean | null;
  sourceIds: string[];
  /** One sentence saying what the record supports, with the limits kept in it. */
  reading: string;
}

export interface FieldAccessNote {
  status: ObservationAccess;
  confidence: NonNullable<Observation['confidence']>;
  observedAt: string;
  note: string;
}

export const ACCESS_STATUS_LABELS: Record<ObservationAccess, string> = {
  confirmed_public: 'Confirmed public when checked',
  conditional: 'Conditional when checked',
  private_restricted: 'Private or restricted when checked',
  temporarily_closed: 'Temporarily closed when checked',
  unknown: 'Unknown',
};

const ALWAYS_OPEN = /(?:open|accessible)\s+at\s+all\s+times/i;
/** Hours for a further area of the same record, e.g. "… Sun Terrace open during daylight hours". */
const FURTHER_HOURS =
  /\b(?:open|closes?|hours|shuts?)\b[^.;]*(?:\bam\b|\bpm\b|daylight|business hours|m-\s?f\b|weekdays?|weekends?|mon|sun)/i;
const HOURS_WITHHELD =
  /^(?:unknown|not posted|not published|not stated|not available|not disclosed|does not disclose|security would not|n\/?a)\b/i;

const READING: Record<Exclude<SpaceAccessBasis, 'not_published'>, string> = {
  always_open: 'The City record states this space is open at all times. Posted signs on site still govern.',
  partly_always_open:
    'The City record describes more than one area with different hours, so not every part of this space is open around the clock.',
  stated_hours: 'The City record states hours for this space. They are recorded hours, not a live open status.',
};

function clean(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

export function isSpaceCategory(category: CategoryId): boolean {
  return SPACE_CATEGORIES.includes(category);
}

export function spaceAccessBasis(hoursText: string | null | undefined): SpaceAccessBasis {
  const value = clean(hoursText);
  if (!value) return 'not_published';
  if (HOURS_WITHHELD.test(value)) return 'not_published';
  const match = ALWAYS_OPEN.exec(value);
  if (!match) return 'stated_hours';
  const rest = value.slice(match.index + match[0].length);
  return FURTHER_HOURS.test(rest) ? 'partly_always_open' : 'always_open';
}

/**
 * The single definition of "open around the clock" used by both the after-dark
 * filter and the inspector. A partly-open space is not eligible.
 */
export function opensAtAllTimes(resource: Resource | undefined): boolean {
  return spaceAccessBasis(clean(resource?.details?.cityHours)) === 'always_open';
}

export function spaceAccessFor(place: Place, resource: Resource | undefined): SpaceAccessSummary | null {
  if (!isSpaceCategory(place.category) || !resource) return null;
  const hoursText = clean(resource.details?.cityHours);
  const basis = spaceAccessBasis(hoursText);
  const indoor = resource.details?.indoor;
  return {
    basis,
    hoursText,
    entranceText: clean(resource.details?.entranceDirections),
    spaceType: clean(resource.details?.spaceType),
    indoor: typeof indoor === 'boolean' ? indoor : null,
    sourceIds: [...resource.sourceIds],
    reading:
      basis === 'not_published'
        ? hoursText
          ? `The City record publishes no hours for this space; its note reads “${hoursText}”.`
          : 'The City record publishes no hours for this space, so Night Map claims none.'
        : READING[basis],
  };
}

/** The observation type a discovery entry starts as, by the category being inspected. */
export function spaceObservationType(category: CategoryId): ObservationType | null {
  if (category === 'popos' || category === 'hangout') return 'popos_observation';
  if (category === 'passage') return 'passage_discovery';
  if (category === 'pedestrian_connection') return 'stairs_ramp_observation';
  return null;
}

/**
 * The latest private observation that actually recorded an access status. Notes
 * left at the default "unknown" are not evidence of anything and are skipped.
 */
export function latestFieldAccess(observations: Observation[], placeId: string): FieldAccessNote | null {
  const notes = observations.flatMap((observation) => {
    if (observation.placeId !== placeId || observation.visibility !== 'private') return [];
    const status = observation.accessStatus;
    if (!status || status === 'unknown') return [];
    return [{
      status,
      confidence: observation.confidence ?? 'unverified' as const,
      observedAt: observation.observedAt,
      note: observation.note,
    }];
  });
  if (notes.length === 0) return null;
  return [...notes].sort((a, b) => b.observedAt.localeCompare(a.observedAt))[0];
}
