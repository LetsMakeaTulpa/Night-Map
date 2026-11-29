import { useMemo, useState } from 'react';
import type { TransitStop } from '../../domain/types';
import { dataset } from '../../data';
import { useStore } from '../../state/store';
import { formatServiceDate, transitServiceMeta } from '../../data/transit-service';
import { transitConnectionDataset, transitConnectionsMeta } from '../../data/transit-connections';
import {
  TRANSFER_BUFFER_SECONDS,
  formatConnectionTime,
  isNextDay,
  planLastConnection,
  readySeconds,
  type LastConnectionOption,
  type LastConnectionResult,
} from '../../domain/last-connection';

/**
 * Stop-to-stop last scheduled connection.
 *
 * A timetable search, not an arrival board: direct trips and one change only,
 * no walking legs, no vehicle positions, no safety judgement.
 */
export function LastConnectionPanel() {
  const { state } = useStore();
  const stops = dataset.data.transit;
  const stopNames = useMemo(() => new Map(stops.map((stop) => [stop.id, stop.name])), [stops]);
  const servedStops = useMemo(() => new Set(transitConnectionDataset.stopIds), []);
  const [origin, setOrigin] = useState<TransitStop | null>(
    () => stops.find((stop) => stop.id === state.selectedStopId) ?? null,
  );
  const [destination, setDestination] = useState<TransitStop | null>(null);
  const [leaveAfter, setLeaveAfter] = useState('22:00');
  const [planned, setPlanned] = useState<LastConnectionResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const serviceDate = formatServiceDate(transitConnectionsMeta.serviceDate);
  const latest = planned
    ? [planned.direct, planned.transfer]
        .filter((option): option is LastConnectionOption => option !== null)
        .sort((a, b) => b.departure - a.departure || a.arrival - b.arrival)[0] ?? null
    : null;

  const changeOrigin = (stop: TransitStop | null) => {
    setOrigin(stop);
    setPlanned(null);
    setError(null);
  };
  const changeDestination = (stop: TransitStop | null) => {
    setDestination(stop);
    setPlanned(null);
    setError(null);
  };
  const changeTime = (value: string) => {
    setLeaveAfter(value);
    setPlanned(null);
    setError(null);
  };

  const submit = () => {
    if (!origin || !destination) {
      setError('Choose both stops.');
      return;
    }
    if (origin.id === destination.id) {
      setError('Choose two different stops.');
      setPlanned(null);
      return;
    }
    const notBefore = readySeconds(leaveAfter);
    if (notBefore === null) {
      setError('Choose a time between 22:00 and 05:00.');
      setPlanned(null);
      return;
    }
    setError(null);
    setPlanned(
      planLastConnection(transitConnectionDataset, {
        originStopId: origin.id,
        destinationStopId: destination.id,
        notBefore,
      }),
    );
  };

  const stopName = (id: string) => stopNames.get(id) ?? id;

  return (
    <div className="route-panel last-connection-panel" data-testid="last-connection-panel">
      <div className="route-head">
        <div>
          <p className="eyebrow">Night service · scheduled</p>
          <h2>Last connection</h2>
        </div>
      </div>

      <section className="route-block">
        <p className="muted small">
          The latest scheduled trip between two Muni stops for {serviceDate}, direct or with one change. This is a
          timetable, not a live arrival board.
        </p>
        <form
          className="connection-form"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <StopPicker label="Origin stop" value={origin} onChange={changeOrigin} />
          <StopPicker label="Destination stop" value={destination} onChange={changeDestination} />
          <label className="field connection-time">
            <span>Leave after (22:00–05:00)</span>
            <input type="time" step={300} value={leaveAfter} onChange={(event) => changeTime(event.target.value)} />
          </label>
          {error && (
            <p className="notice warn" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="button primary wide" disabled={!origin || !destination}>
            Find last connection
          </button>
        </form>
      </section>

      {planned && (
        <section className="route-block connection-results" aria-live="polite">
          <div className="connection-results-head">
            <div>
              <p className="eyebrow">Scheduled · not live</p>
              <h3>{latest ? 'Last scheduled departure' : 'No connection found'}</h3>
            </div>
            <span className="muted small">
              {stopName(planned.originStopId)} → {stopName(planned.destinationStopId)}
            </span>
          </div>

          {latest ? (
            <>
              <p className="connection-latest-time">
                {formatConnectionTime(latest.departure)} → {formatConnectionTime(latest.arrival)}
                {isNextDay(latest.arrival) && <span> next day</span>}
              </p>
              <div className="connection-options">
                {planned.direct && (
                  <OptionCard
                    option={planned.direct}
                    label="Direct"
                    isLatest={latest === planned.direct}
                    stopName={stopName}
                  />
                )}
                {planned.transfer && (
                  <OptionCard
                    option={planned.transfer}
                    label="One change"
                    isLatest={latest === planned.transfer}
                    stopName={stopName}
                  />
                )}
              </div>
              <p className="muted small">
                {planned.direct && planned.transfer
                  ? 'Both options are shown; the highlighted one leaves last.'
                  : planned.direct
                    ? 'No one-change option met the change allowance.'
                    : 'No direct trip is scheduled after this time.'}
              </p>
            </>
          ) : (
            <div className="connection-empty">
              <p>
                {servedStops.has(planned.originStopId)
                  ? `No direct or one-change trip leaves ${stopName(planned.originStopId)} for ${stopName(planned.destinationStopId)} at or after ${formatConnectionTime(planned.notBefore)}.`
                  : `${stopName(planned.originStopId)} has no scheduled departures in this extract's 22:00–05:00 window.`}
              </p>
              <p className="muted small">That is a gap in the scheduled extract, not evidence that no bus runs.</p>
            </div>
          )}
        </section>
      )}

      <section className="route-block">
        <h3>What this does not do</h3>
        <ul className="connection-limits">
          <li>No walking legs: the trip starts and ends at Muni stops.</li>
          <li>
            One change only, at the same stop, with at least {TRANSFER_BUFFER_SECONDS / 60} minutes between arrival and
            the next departure.
          </li>
          <li>
            No live positions, delay estimates or safety judgement. A scheduled trip can be late, diverted or
            cancelled, and this planner cannot see any of that.
          </li>
        </ul>
      </section>

      <details className="incident-source">
        <summary>Source and service date</summary>
        <p>{transitServiceMeta.notice}</p>
        <p>
          Source:{' '}
          <a href={transitServiceMeta.sourceUrl} target="_blank" rel="noreferrer noopener">
            {transitServiceMeta.sourceName}
          </a>
          . Feed window {transitConnectionsMeta.feedStartDate} – {transitConnectionsMeta.feedEndDate}; sampled service
          date {transitConnectionsMeta.serviceDate} ({transitConnectionsMeta.window}). Derived from published
          schedules; no SFMTA or Muni logo is used.
        </p>
      </details>
    </div>
  );
}

function StopPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: TransitStop | null;
  onChange: (stop: TransitStop | null) => void;
}) {
  const [query, setQuery] = useState('');
  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (needle.length < 2) return [];
    return dataset.data.transit
      .filter((stop) =>
        `${stop.name} ${stop.onStreet ?? ''} ${stop.atStreet ?? ''}`.toLowerCase().includes(needle),
      )
      .slice(0, 6);
  }, [query]);

  if (value) {
    return (
      <div className="field connection-stop">
        <span>{label}</span>
        <div className="connection-stop-chosen">
          <strong>{value.name}</strong>
          <span className="muted small">{[value.onStreet, value.atStreet].filter(Boolean).join(' at ')}</span>
          <button
            type="button"
            className="link-button"
            onClick={() => {
              setQuery('');
              onChange(null);
            }}
          >
            Change
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="field connection-stop">
      <span>{label}</span>
      <input
        type="search"
        value={query}
        placeholder="Search a Muni stop"
        aria-label={label}
        autoComplete="off"
        onChange={(event) => setQuery(event.target.value)}
      />
      {matches.length > 0 && (
        <ul className="search-results inline">
          {matches.map((stop) => (
            <li key={stop.id}>
              <button
                type="button"
                className="search-hit"
                onClick={() => {
                  setQuery('');
                  onChange(stop);
                }}
              >
                <span className="hit-kind">STOP</span>
                <span>
                  <strong>{stop.name}</strong>
                  <span className="hit-sub">
                    {[stop.onStreet, stop.atStreet].filter(Boolean).join(' at ')}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {query.trim().length >= 2 && matches.length === 0 && (
        <p className="muted small">No installed Muni stop matches.</p>
      )}
    </div>
  );
}

function OptionCard({
  option,
  label,
  isLatest,
  stopName,
}: {
  option: LastConnectionOption;
  label: string;
  isLatest: boolean;
  stopName: (id: string) => string;
}) {
  return (
    <article className={`connection-option ${isLatest ? 'is-latest' : ''}`}>
      <header>
        <span className="eyebrow">{label}</span>
        {isLatest && <span className="connection-latest">Last</span>}
      </header>
      <p className="connection-option-times">
        {formatConnectionTime(option.departure)} → {formatConnectionTime(option.arrival)}
        {isNextDay(option.arrival) && <span className="muted small"> next day</span>}
      </p>
      <ol className="connection-legs">
        {option.legs.map((leg, index) => (
          <li key={`${leg.route}-${index}`}>
            <strong>Route {leg.route}</strong>
            <span>
              {stopName(leg.boardStopId)} → {stopName(leg.alightStopId)}
            </span>
            <span className="muted small">
              {formatConnectionTime(leg.departure)} → {formatConnectionTime(leg.arrival)}
            </span>
          </li>
        ))}
      </ol>
      {option.kind === 'transfer' && option.transferWaitSeconds !== null && (
        <p className="muted small">
          Change at {stopName(option.transferStopId ?? '')} · {Math.round(option.transferWaitSeconds / 60)} min between
          trips
        </p>
      )}
    </article>
  );
}
