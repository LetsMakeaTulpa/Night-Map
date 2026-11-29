/**
 * Last scheduled connection between two Muni stops.
 *
 * This reads the derived GTFS trip extract: each trip is an ordered list of
 * installed stops with scheduled arrival and departure seconds. It searches two
 * shapes only — stay on one trip, or change once at a shared stop after a fixed
 * change allowance. It never adds walking legs, never reads a vehicle position,
 * and never claims a scheduled trip will run on time.
 *
 * "Last" means the latest scheduled departure at or after the requested time,
 * with the earliest arrival breaking a tie. Times are seconds from the start of
 * the service day, so anything at or above 24:00 is after midnight.
 */

export const NIGHT_WINDOW_START_SECONDS = 22 * 3600;
export const NIGHT_WINDOW_END_SECONDS = 29 * 3600;

/** Minutes a reader needs to change at the same stop. Not a guaranteed connection. */
export const TRANSFER_BUFFER_SECONDS = 5 * 60;

/** [installed stop index, arrival seconds, departure seconds] in sequence order. */
export type ConnectionStopEvent = [number, number, number];

export interface ConnectionTrip {
  route: string;
  stops: ConnectionStopEvent[];
}

export interface ConnectionDataset {
  /** Installed stop ids; a trip event's first value indexes this list. */
  stopIds: string[];
  trips: ConnectionTrip[];
}

export interface LastConnectionQuery {
  originStopId: string;
  destinationStopId: string;
  /** Seconds from the start of the service day, e.g. 22:00 = 79200. */
  notBefore: number;
}

export interface ConnectionLeg {
  route: string;
  boardStopId: string;
  alightStopId: string;
  departure: number;
  arrival: number;
}

export interface LastConnectionOption {
  kind: 'direct' | 'transfer';
  departure: number;
  arrival: number;
  legs: ConnectionLeg[];
  transferStopId: string | null;
  transferWaitSeconds: number | null;
}

export interface LastConnectionResult {
  originStopId: string;
  destinationStopId: string;
  notBefore: number;
  direct: LastConnectionOption | null;
  transfer: LastConnectionOption | null;
}

interface StopEvent {
  trip: number;
  sequence: number;
  stop: number;
  arrival: number;
  departure: number;
}

interface TripIndex {
  stopIndex: Map<string, number>;
  /** Per trip: stop index → the events at that stop, in trip order. */
  tripStops: Map<number, StopEvent[]>[];
  /** Stop index → every trip event at that stop. */
  eventsByStop: Map<number, StopEvent[]>;
}

function buildIndex(dataset: ConnectionDataset): TripIndex {
  const stopIndex = new Map(dataset.stopIds.map((id, index) => [id, index]));
  const tripStops: Map<number, StopEvent[]>[] = [];
  const eventsByStop = new Map<number, StopEvent[]>();

  dataset.trips.forEach((trip, tripNumber) => {
    const byStop = new Map<number, StopEvent[]>();
    trip.stops.forEach(([stop, arrival, departure], sequence) => {
      const event: StopEvent = { trip: tripNumber, sequence, stop, arrival, departure };
      const events = byStop.get(stop);
      if (events) events.push(event);
      else byStop.set(stop, [event]);
      const atStop = eventsByStop.get(stop);
      if (atStop) atStop.push(event);
      else eventsByStop.set(stop, [event]);
    });
    tripStops.push(byStop);
  });

  return { stopIndex, tripStops, eventsByStop };
}

/** Later departure wins; an earlier arrival only breaks a tie. */
function isLaterConnection(candidate: LastConnectionOption, current: LastConnectionOption | null): boolean {
  if (!current) return true;
  if (candidate.departure !== current.departure) return candidate.departure > current.departure;
  return candidate.arrival < current.arrival;
}

function earliestArrival(events: StopEvent[], afterSequence: number, departure: number): StopEvent | null {
  let best: StopEvent | null = null;
  for (const event of events) {
    if (event.sequence <= afterSequence) continue;
    if (event.arrival < departure) continue;
    if (!best || event.arrival < best.arrival) best = event;
  }
  return best;
}

export function planLastConnection(
  dataset: ConnectionDataset,
  query: LastConnectionQuery,
): LastConnectionResult {
  const empty: LastConnectionResult = {
    originStopId: query.originStopId,
    destinationStopId: query.destinationStopId,
    notBefore: query.notBefore,
    direct: null,
    transfer: null,
  };
  if (query.originStopId === query.destinationStopId) return empty;

  const index = buildIndex(dataset);
  const originIndex = index.stopIndex.get(query.originStopId);
  const destinationIndex = index.stopIndex.get(query.destinationStopId);
  if (originIndex === undefined || destinationIndex === undefined) return empty;

  let direct: LastConnectionOption | null = null;
  let transfer: LastConnectionOption | null = null;

  dataset.trips.forEach((trip, tripNumber) => {
    const byStop = index.tripStops[tripNumber];
    const boardings = byStop.get(originIndex) ?? [];
    const arrivals = byStop.get(destinationIndex) ?? [];
    if (boardings.length === 0) return;

    for (const boarding of boardings) {
      if (boarding.departure < query.notBefore) continue;

      // 1. Stay on this trip.
      const alighting = earliestArrival(arrivals, boarding.sequence, boarding.departure);
      if (alighting) {
        const candidate: LastConnectionOption = {
          kind: 'direct',
          departure: boarding.departure,
          arrival: alighting.arrival,
          legs: [
            {
              route: trip.route,
              boardStopId: query.originStopId,
              alightStopId: query.destinationStopId,
              departure: boarding.departure,
              arrival: alighting.arrival,
            },
          ],
          transferStopId: null,
          transferWaitSeconds: null,
        };
        if (isLaterConnection(candidate, direct)) direct = candidate;
      }

      // 2. Ride once, change at a shared stop, then stay on the second trip.
      for (const ride of byStop.values()) {
        for (const transferEvent of ride) {
          if (transferEvent.sequence <= boarding.sequence) continue;
          if (transferEvent.stop === destinationIndex) continue;

          const onwardEvents = index.eventsByStop.get(transferEvent.stop) ?? [];
          for (const onward of onwardEvents) {
            if (onward.trip === tripNumber) continue;
            const onwardTrip = dataset.trips[onward.trip];
            if (onwardTrip.route === trip.route) continue;
            if (onward.departure < transferEvent.arrival + TRANSFER_BUFFER_SECONDS) continue;

            const onwardArrivals = index.tripStops[onward.trip].get(destinationIndex) ?? [];
            const final = earliestArrival(onwardArrivals, onward.sequence, onward.departure);
            if (!final) continue;

            const candidate: LastConnectionOption = {
              kind: 'transfer',
              departure: boarding.departure,
              arrival: final.arrival,
              legs: [
                {
                  route: trip.route,
                  boardStopId: query.originStopId,
                  alightStopId: dataset.stopIds[transferEvent.stop],
                  departure: boarding.departure,
                  arrival: transferEvent.arrival,
                },
                {
                  route: onwardTrip.route,
                  boardStopId: dataset.stopIds[transferEvent.stop],
                  alightStopId: query.destinationStopId,
                  departure: onward.departure,
                  arrival: final.arrival,
                },
              ],
              transferStopId: dataset.stopIds[transferEvent.stop],
              transferWaitSeconds: onward.departure - transferEvent.arrival,
            };
            if (isLaterConnection(candidate, transfer)) transfer = candidate;
          }
        }
      }
    }
  });

  return { ...empty, direct, transfer };
}

/**
 * Parse a clock field into service-day seconds. Values after midnight are
 * treated as the following morning: 01:30 becomes 25:30. Null means the value
 * is outside the planner's 22:00–05:00 window.
 */
export function readySeconds(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  const plain = hours * 3600 + minutes * 60;
  const seconds = hours >= 22 ? plain : hours < 5 ? plain + 24 * 3600 : hours === 5 && minutes === 0 ? NIGHT_WINDOW_END_SECONDS : null;
  if (seconds === null) return null;
  if (seconds < NIGHT_WINDOW_START_SECONDS || seconds > NIGHT_WINDOW_END_SECONDS) return null;
  return seconds;
}

/** "23:42" → "11:42 PM"; hours at or above 24 are the same clock next morning. */
export function formatConnectionTime(seconds: number): string {
  const minutes = Math.round(seconds / 60) % 1440;
  const hours24 = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const suffix = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${String(mins).padStart(2, '0')} ${suffix}`;
}

export function isNextDay(seconds: number): boolean {
  return seconds >= 24 * 3600;
}
