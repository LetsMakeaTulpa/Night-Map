/**
 * Presentation filters for the dispatched-call layer.
 *
 * The City publishes CAD times as San Francisco wall-clock values without an
 * offset, so windows are compared in America/Los_Angeles rather than whatever
 * timezone the browser happens to use. A call with no `close_datetime` is open
 * in the published snapshot; it is not proof that units are still on scene.
 */
import type { IncidentCollection, IncidentFeature } from './incident-shape';

export const CALL_TYPE_OPTIONS = [
  { id: 'all', label: 'All call types' },
  { id: 'traffic', label: 'Traffic & collision' },
  { id: 'police', label: 'Police & alarm' },
  { id: 'fire_ems', label: 'Fire & EMS' },
  { id: 'infrastructure', label: 'Infrastructure' },
  { id: 'other', label: 'Other' },
] as const;

export type CallTypeFilter = (typeof CALL_TYPE_OPTIONS)[number]['id'];

export const CALL_WINDOW_OPTIONS = [
  { id: '15m', label: '15 min', milliseconds: 15 * 60_000 },
  { id: '2h', label: '2 hours', milliseconds: 2 * 60 * 60_000 },
  { id: 'today', label: 'Today', milliseconds: null },
] as const;

export type CallWindow = (typeof CALL_WINDOW_OPTIONS)[number]['id'];

export type CallStatus = 'active' | 'closed';

const SERVICE_ZONE = 'America/Los_Angeles';
const zoneStamp = new Intl.DateTimeFormat('en-CA', {
  timeZone: SERVICE_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/** `YYYY-MM-DDTHH:mm:ss` in the City's timezone, comparable with feed strings. */
function serviceStamp(milliseconds: number): string {
  const parts = Object.fromEntries(
    zoneStamp
      .formatToParts(new Date(milliseconds))
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;
}

export function callStatus(properties: IncidentFeature['properties']): CallStatus {
  return properties.closedAt ? 'closed' : 'active';
}

export function callStatusCounts(collection: IncidentCollection): Record<CallStatus, number> {
  return collection.features.reduce(
    (counts, feature) => {
      counts[callStatus(feature.properties)] += 1;
      return counts;
    },
    { active: 0, closed: 0 },
  );
}

export function filterDispatchedCalls(
  collection: IncidentCollection,
  filters: { type: CallTypeFilter; window: CallWindow },
  now = new Date(),
): IncidentCollection {
  const today = serviceStamp(now.getTime()).slice(0, 10);
  const option = CALL_WINDOW_OPTIONS.find((entry) => entry.id === filters.window);
  const cutoff =
    option && option.milliseconds !== null
      ? serviceStamp(now.getTime() - option.milliseconds)
      : null;

  return {
    ...collection,
    features: collection.features.filter((feature) => {
      if (filters.type !== 'all' && feature.properties.bucket !== filters.type) return false;
      const at = String(feature.properties.at ?? '').slice(0, 19);
      if (!at) return false;
      return cutoff === null ? at.slice(0, 10) === today : at >= cutoff;
    }),
  };
}
