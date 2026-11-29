import { describe, expect, it } from 'vitest';
import {
  formatConnectionTime,
  isNextDay,
  planLastConnection,
  readySeconds,
  type ConnectionDataset,
  type ConnectionTrip,
} from './last-connection';

const dataset = (trips: ConnectionTrip[]): ConnectionDataset => ({
  stopIds: ['a', 'b', 'c', 'd'],
  trips,
});

const at = (hhmm: string) => {
  const seconds = readySeconds(hhmm);
  if (seconds === null) throw new Error(`bad test clock ${hhmm}`);
  return seconds;
};

describe('planLastConnection', () => {
  it('returns the latest direct trip at or after the requested time', () => {
    const result = planLastConnection(
      dataset([
        { route: '5', stops: [[0, at('22:00'), at('22:00')], [2, at('22:30'), at('22:30')]] },
        { route: '7', stops: [[0, at('22:45'), at('22:45')], [2, at('23:15'), at('23:15')]] },
        { route: '14', stops: [[0, at('22:05'), at('22:05')], [2, at('22:30'), at('22:30')]] },
      ]),
      { originStopId: 'a', destinationStopId: 'c', notBefore: at('22:15') },
    );

    expect(result.direct?.departure).toBe(at('22:45'));
    expect(result.direct?.arrival).toBe(at('23:15'));
    expect(result.direct?.legs.map((leg) => leg.route)).toEqual(['7']);
    expect(result.transfer).toBeNull();
  });

  it('finds a one-transfer trip with the change allowance', () => {
    const result = planLastConnection(
      dataset([
        { route: '5', stops: [[0, at('22:00'), at('22:00')], [1, at('22:10'), at('22:10')]] },
        { route: '7', stops: [[1, at('22:18'), at('22:18')], [2, at('22:35'), at('22:35')]] },
      ]),
      { originStopId: 'a', destinationStopId: 'c', notBefore: at('22:00') },
    );

    expect(result.transfer?.departure).toBe(at('22:00'));
    expect(result.transfer?.transferStopId).toBe('b');
    expect(result.transfer?.transferWaitSeconds).toBe(8 * 60);
    expect(result.transfer?.legs).toHaveLength(2);
    expect(result.transfer?.legs.map((leg) => leg.route)).toEqual(['5', '7']);
  });

  it('rejects a change shorter than the allowance', () => {
    const result = planLastConnection(
      dataset([
        { route: '5', stops: [[0, at('22:00'), at('22:00')], [1, at('22:10'), at('22:10')]] },
        { route: '7', stops: [[1, at('22:12'), at('22:12')], [2, at('22:35'), at('22:35')]] },
      ]),
      { originStopId: 'a', destinationStopId: 'c', notBefore: at('22:00') },
    );

    expect(result.transfer).toBeNull();
  });

  it('does not count a second trip on the same route as a change', () => {
    const result = planLastConnection(
      dataset([
        { route: '5', stops: [[0, at('22:00'), at('22:00')], [1, at('22:10'), at('22:10')]] },
        { route: '5', stops: [[1, at('22:18'), at('22:18')], [2, at('22:35'), at('22:35')]] },
      ]),
      { originStopId: 'a', destinationStopId: 'c', notBefore: at('22:00') },
    );

    expect(result.transfer).toBeNull();
  });

  it('chooses the change with the latest departure', () => {
    const result = planLastConnection(
      dataset([
        { route: '5', stops: [[0, at('22:00'), at('22:00')], [1, at('22:05'), at('22:05')]] },
        { route: '7', stops: [[1, at('22:20'), at('22:20')], [2, at('22:40'), at('22:40')]] },
        { route: '9', stops: [[0, at('22:15'), at('22:15')], [3, at('22:20'), at('22:20')]] },
        { route: '12', stops: [[3, at('22:30'), at('22:30')], [2, at('22:50'), at('22:50')]] },
      ]),
      { originStopId: 'a', destinationStopId: 'c', notBefore: at('22:00') },
    );

    expect(result.transfer?.departure).toBe(at('22:15'));
    expect(result.transfer?.legs.map((leg) => leg.route)).toEqual(['9', '12']);
  });

  it('works on the after-midnight side of the service day', () => {
    const result = planLastConnection(
      dataset([
        { route: '5', stops: [[0, at('01:00'), at('01:00')], [1, at('01:10'), at('01:10')]] },
        { route: '7', stops: [[1, at('01:20'), at('01:20')], [2, at('01:40'), at('01:40')]] },
      ]),
      { originStopId: 'a', destinationStopId: 'c', notBefore: at('00:30') },
    );

    expect(result.transfer?.departure).toBe(at('01:00'));
    expect(result.transfer?.arrival).toBe(at('01:40'));
    expect(isNextDay(result.transfer!.arrival)).toBe(true);
  });

  it('returns nothing for the same stop or a stop without service', () => {
    const withTrip = dataset([
      { route: '5', stops: [[0, at('22:00'), at('22:00')], [2, at('22:10'), at('22:10')]] },
    ]);

    expect(
      planLastConnection(withTrip, { originStopId: 'a', destinationStopId: 'a', notBefore: at('22:00') }),
    ).toMatchObject({ direct: null, transfer: null });
    expect(
      planLastConnection(withTrip, { originStopId: 'a', destinationStopId: 'b', notBefore: at('22:00') }),
    ).toMatchObject({ direct: null, transfer: null });
    expect(
      planLastConnection(withTrip, { originStopId: 'a', destinationStopId: 'missing', notBefore: at('22:00') }),
    ).toMatchObject({ direct: null, transfer: null });
  });
});

describe('readySeconds', () => {
  it('treats times after midnight as the following morning', () => {
    expect(readySeconds('22:00')).toBe(22 * 3600);
    expect(readySeconds('00:30')).toBe(24 * 3600 + 30 * 60);
    expect(readySeconds('04:59')).toBe(24 * 3600 + 4 * 3600 + 59 * 60);
    expect(readySeconds('05:00')).toBe(29 * 3600);
  });

  it('rejects times outside the night window', () => {
    expect(readySeconds('21:59')).toBeNull();
    expect(readySeconds('12:00')).toBeNull();
    expect(readySeconds('05:01')).toBeNull();
    expect(readySeconds('nope')).toBeNull();
  });
});

describe('formatConnectionTime', () => {
  it('prints the next-morning clock for hours at or above 24', () => {
    expect(formatConnectionTime(22 * 3600)).toBe('10:00 PM');
    expect(formatConnectionTime(24 * 3600 + 5 * 60)).toBe('12:05 AM');
    expect(formatConnectionTime(29 * 3600)).toBe('5:00 AM');
  });
});
