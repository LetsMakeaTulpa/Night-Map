import raw from './transit-connections.json';
import type { ConnectionDataset, ConnectionTrip } from '../domain/last-connection';

/**
 * Trip-level overnight service derived from the same SFMTA GTFS run as
 * `transit-service.json`.
 *
 * Each trip is the ordered installed-stop sequence with scheduled arrival and
 * departure seconds. It carries no vehicle position, no real-time estimate and
 * no walking leg. The licence notice travels in the file and is shown in the
 * planner's provenance.
 */
export interface TransitConnectionsMeta {
  generatedAt: string;
  sourceName: string;
  sourceUrl: string;
  feedUrl: string;
  feedStartDate: string;
  feedEndDate: string;
  serviceDate: string;
  serviceDay: string;
  window: string;
  notice: string;
  counts: {
    trips: number;
    stopEvents: number;
    stops: number;
    routes: number;
  };
}

interface TransitConnectionsFile {
  meta: TransitConnectionsMeta;
  stopIds: string[];
  trips: ConnectionTrip[];
}

const file = raw as unknown as TransitConnectionsFile;

export const transitConnectionsMeta = file.meta;

export const transitConnectionDataset: ConnectionDataset = {
  stopIds: file.stopIds,
  trips: file.trips,
};
