import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { CATEGORIES } from '../../domain/categories';
import { dataset } from '../../data';
import { useStore } from '../../state/store';
import {
  activeFilterCount,
  categoryCountsForResults,
  filteredViews,
  nearbyViews,
  viewsInBounds,
} from '../../state/selectors';
import { searchLocal, type SearchHit } from '../../services/search';
import { geocodePhoton, GeocodeError } from '../../services/geocoding';
import { formatDistance, haversineMeters, pointInBbox, walkingMinutes } from '../../domain/geo';
import {
  formatServiceClock,
  hasOvernightService,
  overnightServiceFor,
  transitServiceMeta,
} from '../../data/transit-service';
import { freshCheckCount, isFreshCheck, latestPlaceChecks, SURVEY_CHECK_DAYS } from '../../domain/survey';
import { formatDate } from '../../domain/status';
import { EmptyState, EvidencePill, OutsideCoverageTag, PathIcon, useOnline } from '../ui';
import { CATEGORY_BY_ID } from '../../domain/categories';
import {
  QUICK_VIEWS,
  QUICK_VIEW_IDS,
  isQuickViewActive,
  quickViewPatch,
  type QuickViewId,
} from '../../domain/discovery-presets';
import { requestSurveyFlyTo } from '../../map/survey-flyto';
import { outsideCoverageInfo, pointInCoverage, viewportTouchesCoverage } from '../../map/coverage';
import { COVERAGE_BBOX } from '../../map/style';
import { requestFitCoverage, requestFitRecords } from '../../map/viewport-actions';

const QUICK_VIEW_ICON: Record<QuickViewId, string> = {
  essentials: '🧭',
  'after-dark': '🌙',
  connections: '🚇',
  scenes: '✨',
  'still-running': '🕛',
};

export function SearchBar({ autoFocus = false, onNavigate }: { autoFocus?: boolean; onNavigate?: () => void }) {
  const { state, actions } = useStore();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [wideResults, setWideResults] = useState<SearchHit[] | null>(null);
  const [wideLoading, setWideLoading] = useState(false);
  const [wideError, setWideError] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const online = useOnline();
  const [outsidePending, setOutsidePending] = useState<{
    hit: SearchHit;
    nearest: [number, number];
    distanceMeters: number;
  } | null>(null);

  const localHits = useMemo(
    () => (query.trim().length >= 2 ? searchLocal(query, dataset.data) : []),
    [query],
  );

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  // The warning moves focus to its action, so Escape must close it from there
  // as well as from the search input.
  useEffect(() => {
    if (!outsidePending) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setOutsidePending(null);
      setOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [outsidePending]);

  const choose = (hit: SearchHit) => {
    const outside = outsideCoverageInfo(hit.coordinates, COVERAGE_BBOX);
    if (outside) {
      // Do not select or fly yet. The result is outside the mapped extract, so
      // the warning replaces the result list and offers the nearest covered
      // point instead of dropping the camera into blank map.
      setOpen(false);
      setOutsidePending({ hit, ...outside });
      return;
    }
    setOpen(false);
    setQuery('');
    setOutsidePending(null);
    if (hit.placeId) {
      actions.selectPlace(hit.placeId);
      actions.setSheet('peek');
      onNavigate?.();
    } else {
      actions.selectExternal({ label: hit.title, detail: hit.subtitle, coordinates: hit.coordinates });
      actions.notify(`${hit.title} — map moved. No resource record is attached to this label.`);
      onNavigate?.();
    }
  };

  const showNearestCovered = () => {
    if (!outsidePending) return;
    const { hit, nearest, distanceMeters } = outsidePending;
    setOutsidePending(null);
    actions.selectExternal({
      label: hit.title,
      detail: `${hit.subtitle} · nearest covered point`,
      coordinates: nearest,
      note: 'nearest covered point',
    });
    actions.notify(
      `${hit.title} is outside Night Map coverage. Showing the nearest covered point, ${formatDistance(distanceMeters, state.settings.units)} from the result and inside the boundary.`,
      'warn',
    );
    onNavigate?.();
  };

  const dismissOutside = () => {
    setOutsidePending(null);
    // Keep the query so the result list is one click away if the reader wants
    // to choose a different hit.
    setOpen(true);
  };

  const searchWider = async () => {
    if (!query.trim() || !online) return;
    setOutsidePending(null);
    setWideLoading(true);
    setWideError(null);
    try {
      const results = await geocodePhoton(query.trim());
      setWideResults(
        results.map((r) => ({
          id: `geo:${r.coordinates.join(',')}`,
          kind: 'street' as const,
          title: r.label,
          subtitle: `${r.detail} · outside the Night Map index`,
          coordinates: r.coordinates,
        })),
      );
    } catch (err) {
      setWideError(err instanceof GeocodeError ? err.message : 'Address lookup failed.');
    } finally {
      setWideLoading(false);
    }
  };

  const results = wideResults ?? localHits;

  return (
    <div className="searchbar" ref={wrapRef}>
      <div className="search-input">
        <svg viewBox="0 0 24 24" aria-hidden="true" className="search-icon">
          <circle cx="10.5" cy="10.5" r="6.2" />
          <path d="m15 15 5 5" />
        </svg>
        <input
          ref={inputRef}
          type="search"
          value={query}
          placeholder="Search places, restrooms, streets…"
          aria-label="Search Night Map"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setWideResults(null);
            setOutsidePending(null);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results[0]) choose(results[0]);
            if (e.key === 'Escape') setOpen(false);
          }}
        />
        {query && (
          <button
            type="button"
            className="icon-button"
            aria-label="Clear search"
            onClick={() => {
              setQuery('');
              setWideResults(null);
              setOutsidePending(null);
            }}
          >
            ×
          </button>
        )}
      </div>

      {outsidePending ? (
        <div
          className="search-outside"
          role="alertdialog"
          aria-label="Search result outside Night Map coverage"
          data-testid="search-outside-warning"
        >
          <p className="search-outside-eyebrow">Outside Night Map coverage</p>
          <h3>{outsidePending.hit.title}</h3>
          <p>
            This result sits beyond the bundled central-San Francisco extract. The map past the amber dashed
            boundary is intentionally blank, so the camera has not moved.
          </p>
          <p className="search-outside-nearest">
            Nearest covered point{' '}
            <strong>{formatDistance(outsidePending.distanceMeters, state.settings.units)}</strong> away, just
            inside the boundary.
          </p>
          <div className="search-outside-actions">
            <button type="button" className="button small" autoFocus onClick={showNearestCovered}>
              Show nearest covered point
            </button>
            <button type="button" className="button ghost small" onClick={dismissOutside}>
              Cancel
            </button>
          </div>
        </div>
      ) : open && query.trim().length >= 2 && (
        <div className="search-results" role="listbox" aria-label="Search results">
          {wideResults && (
            <p className="search-scope">
              Wider address search — results outside the amber boundary are labelled and will not move the
              camera there.
            </p>
          )}
          {results.slice(0, 8).map((hit) => {
            const outside = outsideCoverageInfo(hit.coordinates, COVERAGE_BBOX);
            return (
              <button key={hit.id} type="button" className="search-hit" role="option" aria-selected={false} onClick={() => choose(hit)}>
                <span className={`hit-kind hit-${hit.kind}`}>{hit.kind === 'place' ? 'PLACE' : hit.kind.toUpperCase()}</span>
                <span>
                  <strong>{hit.title}</strong>
                  <span className="hit-sub">{hit.subtitle}</span>
                  {outside && <span className="hit-outside">Outside coverage</span>}
                </span>
              </button>
            );
          })}
          {results.length === 0 && (
            <p className="search-empty">
              Nothing in the Night Map index. That is not proof the place does not exist — the index covers a central
              slice of the city only.
            </p>
          )}
          <div className="search-foot">
            {state.settings.geocodingProvider === 'photon' && online ? (
              <button type="button" className="link-button" onClick={() => void searchWider()} disabled={wideLoading}>
                {wideLoading ? 'Searching wider city…' : 'Search the wider city (Photon)'}
              </button>
            ) : (
              <span className="muted small">Local index only. Wider geocoding is off in Settings.</span>
            )}
          </div>
          {wideError && <p className="notice warn">{wideError}</p>}
        </div>
      )}
    </div>
  );
}

export function FilterBar({ compact = false }: { compact?: boolean }) {
  const { state, actions } = useStore();
  const [expanded, setExpanded] = useState(!compact);
  const active = activeFilterCount(state.filters);
  const matching = useMemo(
    () => filteredViews(state, dataset),
    // Camera bounds are not a filter input: a pan changes counts, not matches.
    [state.filters, state.reference, state.saved, state.observations, state.overrides],
  );
  const allCategories = useMemo(() => CATEGORIES.map((category) => category.id), []);
  // Chip counts describe what each category would contribute in this view,
  // including categories that are currently switched off. Applying the active
  // category filter here would paint every disabled chip as an empty result.
  const available = useMemo(
    () => filteredViews({ ...state, filters: { ...state.filters, categories: allCategories } }, dataset),
    [state.filters, state.reference, state.saved, state.observations, state.overrides, allCategories],
  );
  const availableCounts = useMemo(() => categoryCountsForResults(available), [available]);
  const availableInView = useMemo(
    () => viewsInBounds(available, state.viewportBounds),
    [available, state.viewportBounds],
  );
  const availableInViewCounts = useMemo(
    () => categoryCountsForResults(availableInView),
    [availableInView],
  );
  const inViewTotal = useMemo(
    () => viewsInBounds(matching, state.viewportBounds).length,
    [matching, state.viewportBounds],
  );
  // Only in-extract records can be framed. A match beyond the boundary has no
  // mapped ground to zoom to, so the recovery becomes "show coverage" instead
  // of promising a camera move to a blank area.
  const fitTargetCount = useMemo(
    () => matching.filter((view) => pointInCoverage(view.place.geometry.coordinates, COVERAGE_BBOX)).length,
    [matching],
  );
  const outsideView = state.viewportBounds
    ? !viewportTouchesCoverage(state.viewportBounds, COVERAGE_BBOX)
    : false;
  const unpopulatedCategories = CATEGORIES.filter(
    (category) => state.filters.categories.includes(category.id) && (dataset.categoryCounts[category.id] ?? 0) === 0,
  );

  // Quick-view definitions live in one tested module so labels and active
  // states always match the filter state they apply.
  const applyPreset = (preset: QuickViewId) => {
    actions.setFilter(quickViewPatch(preset));
    // A stop view has to switch the stop layer on, or the chip would filter a
    // layer the reader cannot see.
    if (QUICK_VIEWS[preset].overnightStops) actions.setLayer('transit-stops', true);
  };
  const isPresetActive = (preset: QuickViewId) => isQuickViewActive(state.filters, preset);

  // A quick-view chip reports what pressing it would show: matches in the
  // current view once the map has reported one, otherwise matches overall. It
  // uses the same filtered record set and bounds test as the in-view counts.
  const quickViewCounts = useMemo(() => {
    const counts = {} as Record<QuickViewId, { total: number; inView: number }>;
    for (const id of QUICK_VIEW_IDS) {
      if (id === 'still-running') {
        // This view counts Muni stops, not places: the places list is hidden.
        const stops = dataset.data.transit.filter((stop) => hasOvernightService(stop.id));
        const bounds = state.viewportBounds;
        counts[id] = {
          total: stops.length,
          inView: bounds
            ? stops.filter((stop) => pointInBbox(stop.geometry.coordinates, bounds)).length
            : stops.length,
        };
        continue;
      }
      const views = filteredViews(
        { ...state, filters: { ...state.filters, ...quickViewPatch(id) } },
        dataset,
      );
      counts[id] = {
        total: views.length,
        inView: state.viewportBounds ? viewsInBounds(views, state.viewportBounds).length : views.length,
      };
    }
    return counts;
  }, [state.filters, state.reference, state.saved, state.observations, state.overrides, state.viewportBounds]);
  const activeQuickView = QUICK_VIEW_IDS.find((id) => isQuickViewActive(state.filters, id)) ?? null;
  // A preset can match plenty of records while the current view holds none.
  // The chip count says zero; this notice explains it and offers the fit.
  const quickViewEmpty =
    activeQuickView !== null &&
    // Still running counts stops, not place records: the place-fit recovery
    // would frame the wrong dataset, so the chip count stands alone.
    activeQuickView !== 'still-running' &&
    Boolean(state.viewportBounds) &&
    !outsideView &&
    quickViewCounts[activeQuickView].inView === 0 &&
    quickViewCounts[activeQuickView].total > 0;

  return (
    <div className="filterbar">
      <div className="filter-presets" aria-label="Quick map views">
        <span className="filter-presets-label">Quick views</span>
        {QUICK_VIEW_IDS.map((id) => {
          const { total, inView } = quickViewCounts[id];
          const count = state.viewportBounds ? inView : total;
          const active = isPresetActive(id);
          return (
            <button
              key={id}
              type="button"
              className={`button ghost tiny ${active ? 'is-active' : ''}`}
              aria-pressed={active}
              aria-label={`${QUICK_VIEWS[id].label} quick view, ${count} ${state.viewportBounds ? 'in view' : 'matching'}`}
              title={
                id === 'still-running'
                  ? `${state.viewportBounds ? `${inView} in view · ` : ''}${total} stops with scheduled Muni service between 22:00 and 05:00. Scheduled only, not live arrivals.`
                  : state.viewportBounds
                    ? `${inView} in view · ${total} matching ${total === 1 ? 'record' : 'records'}`
                    : `${total} ${total === 1 ? 'record' : 'records'} in this release`
              }
              onClick={() => applyPreset(id)}
              data-testid={`quick-view-${id}`}
            >
              <span className="filter-preset-icon" aria-hidden="true">{QUICK_VIEW_ICON[id]}</span>
              {QUICK_VIEWS[id].label}
              <span className="filter-count" data-testid={`quick-view-count-${id}`}>{count}</span>
            </button>
          );
        })}
      </div>
      {quickViewEmpty && activeQuickView && (
        <div className="filter-view-status is-empty-view" role="status" data-testid="quick-view-empty">
          <span>
            <strong>{QUICK_VIEWS[activeQuickView].label}</strong> has{' '}
            {quickViewCounts[activeQuickView].total}{' '}
            {quickViewCounts[activeQuickView].total === 1 ? 'match' : 'matches'} outside this view.
          </span>
          <button type="button" className="link-button" onClick={requestFitRecords}>
            Fit to {quickViewCounts[activeQuickView].total}{' '}
            {quickViewCounts[activeQuickView].total === 1 ? 'match' : 'matches'}
          </button>
        </div>
      )}
      <p className="filter-presets-note">Quick views change filters only; they do not confirm current hours, entry rights, or accessibility.</p>
      {state.viewportBounds && !quickViewEmpty && (outsideView || matching.length > 0) && (
        <div
          className={`filter-view-status ${outsideView ? 'is-outside' : inViewTotal === 0 ? 'is-empty-view' : ''}`}
          role="status"
          data-testid="filter-view-status"
        >
          {outsideView ? (
            <>
              <span><strong>Outside coverage</strong> · this view is beyond the mapped extract.</span>
              <button type="button" className="link-button" onClick={requestFitCoverage}>
                Show all coverage
              </button>
            </>
          ) : inViewTotal === 0 ? (
            <>
              <span>
                <strong>No records in this view</strong> · {matching.length}{' '}
                {matching.length === 1 ? 'record matches' : 'records match'} the current filters elsewhere.
              </span>
              {fitTargetCount > 0 ? (
                <button type="button" className="link-button" onClick={requestFitRecords}>
                  Zoom to {fitTargetCount} {fitTargetCount === 1 ? 'record' : 'records'}
                </button>
              ) : (
                <button type="button" className="link-button" onClick={requestFitCoverage}>
                  Show all coverage
                </button>
              )}
            </>
          ) : (
            <span>
              <strong>{inViewTotal}</strong> of {matching.length} matching{' '}
              {matching.length === 1 ? 'record' : 'records'} in view
            </span>
          )}
        </div>
      )}
      <div className="filter-chips">
        {CATEGORIES.map((category) => {
          const enabled = state.filters.categories.includes(category.id);
          const installed = dataset.categoryCounts[category.id] ?? 0;
          const matchingCount = availableCounts[category.id] ?? 0;
          const inView = availableInViewCounts[category.id] ?? 0;
          const count = state.viewportBounds ? inView : installed;
          return (
            <button
              key={category.id}
              type="button"
              className={`filter-chip ${enabled ? 'is-active' : ''} ${installed === 0 ? 'is-empty' : ''}`}
              aria-pressed={enabled}
              onClick={() => actions.toggleCategory(category.id)}
              title={
                installed === 0
                  ? category.serviceNote ?? 'No places installed in this release'
                  : state.viewportBounds
                    ? `${inView} in view · ${matchingCount} matching ${matchingCount === 1 ? 'record' : 'records'} · ${installed} installed in this release`
                    : `${installed} places in this release`
              }
              style={{ '--chip': category.color } as CSSProperties}
            >
              <span className="filter-dot" aria-hidden="true" />
              {category.short}
              <span className="filter-count">{count}</span>
            </button>
          );
        })}
      </div>
      {unpopulatedCategories.length > 0 && (
        <p className="filter-empty-note" role="note">
          <strong>Not yet populated:</strong> {unpopulatedCategories.map((category) => category.label).join(', ')}.
          These categories have no verified places in this central-SF release; their absence is not evidence that they do not exist.
        </p>
      )}
      <button type="button" className="link-button filters-toggle" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}>
        {expanded ? 'Hide conditions' : `Conditions${active ? ` (${active})` : ''}`}
      </button>
      {expanded && (
        <div className="condition-grid">
          <label className={`condition ${state.filters.openNow ? 'is-active' : ''}`}>
            <input
              type="checkbox"
              checked={state.filters.openNow}
              onChange={(e) => actions.setFilter({ openNow: e.target.checked })}
            />
            Open now
            <span className="condition-note">Only places with published hours and a check within 90 days can pass.</span>
          </label>
          <label className={`condition ${state.filters.freeOnly ? 'is-active' : ''}`}>
            <input
              type="checkbox"
              checked={state.filters.freeOnly}
              onChange={(e) => actions.setFilter({ freeOnly: e.target.checked })}
            />
            Free
            <span className="condition-note">Only where the source states the service is free.</span>
          </label>
          <label className={`condition ${state.filters.verifiedOnly ? 'is-active' : ''}`}>
            <input
              type="checkbox"
              checked={state.filters.verifiedOnly}
              onChange={(e) => actions.setFilter({ verifiedOnly: e.target.checked })}
            />
            Recently checked
            <span className="condition-note">Official or provider-checked within the last 90 days.</span>
          </label>
          <label className={`condition ${state.filters.nearTransit ? 'is-active' : ''}`}>
            <input
              type="checkbox"
              checked={state.filters.nearTransit}
              onChange={(e) => actions.setFilter({ nearTransit: e.target.checked })}
            />
            Near transit
            <span className="condition-note">Within ~400 m of a mapped Muni stop, straight line.</span>
          </label>
          <label className={`condition ${state.filters.accessibleOnly ? 'is-active' : ''}`}>
            <input
              type="checkbox"
              checked={state.filters.accessibleOnly}
              onChange={(e) => actions.setFilter({ accessibleOnly: e.target.checked })}
            />
            Accessibility documented
            <span className="condition-note">
              Installed places contain no documented accessibility details, so this filter returns nothing by design.
            </span>
          </label>
          <label className={`condition ${state.filters.afterDark ? 'is-active' : ''}`}>
            <input
              type="checkbox"
              checked={state.filters.afterDark}
              onChange={(e) => actions.setFilter({ afterDark: e.target.checked })}
            />
            After-dark POPOS
            <span className="condition-note">Only spaces whose City listing says “open at all times”. Published wording is not a live access check or permission to enter.</span>
          </label>
          <label className="condition walk-filter">
            Walking limit
            <span className="condition-note">Distance is straight-line, not a route.</span>
            <input
              type="range"
              min={0}
              max={40}
              step={5}
              value={state.filters.maxWalkMinutes}
              onChange={(e) => actions.setFilter({ maxWalkMinutes: Number(e.target.value) })}
            />
            <span className="walk-value">{state.filters.maxWalkMinutes === 0 ? 'Any distance' : `≤ ${state.filters.maxWalkMinutes} min walk`}</span>
          </label>
          {active > 0 && (
            <button type="button" className="link-button" onClick={actions.resetFilters}>
              Reset {active} condition{active === 1 ? '' : 's'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Still running is a stop view, not a place list. It keeps the map's scheduled
 * overnight stops in the sheet and opens the same stop card as a map click.
 */
function StillRunningList() {
  const { state, actions } = useStore();
  const stops = useMemo(
    () =>
      dataset.data.transit
        .filter((stop) => hasOvernightService(stop.id))
        .map((stop) => {
          const distanceMeters = haversineMeters(state.reference.coordinates, stop.geometry.coordinates);
          return {
            stop,
            service: overnightServiceFor(stop.id),
            distanceMeters,
            walkMinutes: walkingMinutes(distanceMeters),
          };
        })
        .sort((a, b) => a.distanceMeters - b.distanceMeters),
    [state.reference],
  );
  const inViewCount = state.viewportBounds
    ? stops.filter(({ stop }) => pointInBbox(stop.geometry.coordinates, state.viewportBounds!)).length
    : 0;

  return (
    <div className="nearby">
      <div className="nearby-head">
        <div>
          <p className="eyebrow">Still running · scheduled night service</p>
          <h2 data-testid="nearby-stop-count">
            {stops.length} stops with scheduled night service
            {state.viewportBounds && stops.length > 0 && (
              <span className="nearby-view-count">{inViewCount} in view</span>
            )}
          </h2>
          <p className="muted small">
            Scheduled departures between 22:00 and 05:00 on {transitServiceMeta.serviceDate}. These are timetables,
            not live arrivals. Sorted by straight-line distance from {state.reference.label}.
          </p>
        </div>
      </div>
      <FilterBar compact />
      {stops.length === 0 ? (
        <EmptyState title="No stop has scheduled night service in this build">
          That is missing timetable data, not evidence that no bus runs. Clear the quick view to return to places.
        </EmptyState>
      ) : (
        <ul className="nearby-list" data-testid="nearby-stop-list">
          {stops.map(({ stop, service, distanceMeters, walkMinutes }) => (
            <li key={stop.id} className="nearby-row">
              <button type="button" className="nearby-main" onClick={() => actions.selectStop(stop.id)}>
                <span className="nearby-mark" style={{ background: 'var(--accent)' }} aria-hidden="true">
                  <PathIcon path="M5 3.5h14v14H5zM5 10h14M9 17.5V20M15 17.5V20M8.5 6.5h.01M15.5 6.5h.01" size={16} />
                </span>
                <span className="nearby-body">
                  <span className="nearby-title">{stop.name}</span>
                  <span className="nearby-sub">
                    {[stop.onStreet, stop.atStreet].filter(Boolean).join(' at ') || 'Street location in the Muni inventory'}
                    {' · '}
                    {formatDistance(distanceMeters, state.settings.units)} · {walkMinutes} min walk
                  </span>
                  <span className="nearby-tags">
                    {service?.owl && <span className="tag">Owl</span>}
                    {service?.routes.map((route) => (
                      <span key={route.route} className="tag transit">{route.route}</span>
                    ))}
                    {service && (
                      <span className="tag">last {formatServiceClock(service.lastDeparture)}</span>
                    )}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="coverage-foot">
        Scheduled only: a trip can be late, diverted or cancelled. Night Map cannot see a vehicle or promise an arrival.
      </p>
    </div>
  );
}

export function NearbyList({ mode = 'nearby' }: { mode?: 'nearby' | 'results' }) {
  const { state } = useStore();
  return state.filters.overnightStops ? <StillRunningList /> : <NearbyPlaceList mode={mode} />;
}

function NearbyPlaceList({ mode = 'nearby' }: { mode?: 'nearby' | 'results' }) {
  const { state, actions } = useStore();
  const views = useMemo(
    () => (mode === 'nearby' ? nearbyViews(state, dataset) : filteredViews(state, dataset)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.filters, state.reference, state.saved, mode],
  );
  const [surveyMode, setSurveyMode] = useState(false);
  const [lastCheck, setLastCheck] = useState<{ id: string; name: string } | null>(null);
  const surveyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!surveyMode) return;
    surveyRef.current?.scrollIntoView({ block: 'nearest' });
  }, [surveyMode]);
  const checks = useMemo(() => latestPlaceChecks(state.observations), [state.observations]);
  const checkedCount = useMemo(
    () => freshCheckCount(checks, views.map((view) => view.place.id)),
    [checks, views],
  );
  const inViewCount = viewsInBounds(views, state.viewportBounds).length;

  const recordCheck = async (view: (typeof views)[number]) => {
    const created = await actions.createObservation({
      placeId: view.place.id,
      placeName: view.place.name,
      geometry: view.place.geometry.coordinates,
      type: 'resource_present',
      note: 'Confirmed on site during a nearby survey.',
      observedAt: new Date().toISOString(),
      photo: null,
    });
    setLastCheck({ id: created.id, name: view.place.name });
  };

  const undoCheck = async () => {
    if (!lastCheck) return;
    await actions.deleteObservation(lastCheck.id);
    setLastCheck(null);
  };

  return (
    <div className="nearby">
      <div className="nearby-head">
        <div>
          <p className="eyebrow">{mode === 'nearby' ? 'Nearby, in walking order' : 'All matching places'}</p>
          <h2>
            {views.length} {views.length === 1 ? 'place' : 'places'}
            {state.viewportBounds && views.length > 0 && (
              <span className="nearby-view-count">
                {inViewCount} in view
              </span>
            )}
          </h2>
        </div>
        <div className="nearby-head-tools">
          <button
            type="button"
            className={`button small ${surveyMode ? 'primary' : 'ghost'}`}
            aria-pressed={surveyMode}
            onClick={() => setSurveyMode((on) => !on)}
          >
            {surveyMode ? 'Done surveying' : 'Survey nearby'}
          </button>
          <div className="reference-pill">
            <PathIcon path="M12 3.5 20 12l-8 8.5L4 12z" />
            <span>{state.reference.label}</span>
            <button type="button" onClick={() => void actions.useCurrentLocation()} aria-label="Use my location for distances">
              Use mine
            </button>
          </div>
        </div>
      </div>
      <FilterBar compact />
      {surveyMode && (
        <div className="survey-bar" ref={surveyRef}>
          <div className="survey-bar-head">
            <span>
              <strong>
                {checkedCount} of {views.length}
              </strong>{' '}
              checked within {SURVEY_CHECK_DAYS} days
            </span>
            {lastCheck && (
              <button type="button" className="link-button" onClick={() => void undoCheck()}>
                Undo last check
              </button>
            )}
          </div>
          <div className="survey-track" aria-hidden="true">
            <span style={{ width: `${views.length ? Math.round((checkedCount / views.length) * 100) : 0}%` }} />
          </div>
          <p className="muted small">
            A check records that you saw the place. It is private to this device, expires after two weeks, and never
            changes the City or provider record.
          </p>
        </div>
      )}
      {views.length === 0 ? (
        <EmptyState
          title="Nothing passes these conditions"
          action={
            <button type="button" className="button ghost small" onClick={actions.resetFilters}>
              Clear conditions
            </button>
          }
        >
          {state.filters.accessibleOnly
            ? 'The accessibility condition is currently impossible: no installed record has documented accessibility details. Night Map will not mark a place accessible without a source.'
            : 'That can be true for a reason: the release covers a central slice of the city, and some categories have no verified places at all. Widen the walking limit or turn conditions off — and do not read an empty list as “nothing exists here”.'}
        </EmptyState>
      ) : (
        <ul className="nearby-list">
          {views.map((view) => {
            const def = CATEGORY_BY_ID.get(view.place.category);
            const selected = state.selectedPlaceId === view.place.id;
            const outsideCoverage = outsideCoverageInfo(view.place.geometry.coordinates, COVERAGE_BBOX);
            const checkedAt = checks.get(view.place.id);
            const freshCheck = isFreshCheck(checkedAt);
            return (
              <li key={view.place.id} className={`nearby-row ${selected ? 'is-selected' : ''}`}>
                <button
                  type="button"
                  className="nearby-main"
                  onClick={() => {
                    actions.selectPlace(view.place.id);
                    if (surveyMode) {
                      requestSurveyFlyTo({
                        placeId: view.place.id,
                        coordinates: view.place.geometry.coordinates,
                      });
                    }
                  }}
                >
                  <span className="nearby-mark" style={{ background: def?.color }}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d={def?.icon} />
                    </svg>
                  </span>
                  <span className="nearby-body">
                    <span className="nearby-title">
                      {view.place.name}
                      {view.saved && <span className="saved-mark" title="Saved on this device">★</span>}
                    </span>
                    <span className="nearby-sub">
                      {view.place.address ?? 'No address in the record'} · {formatDistance(view.distanceMeters, state.settings.units)} · {view.walkMinutes} min walk
                    </span>
                    <span className="nearby-tags">
                      {outsideCoverage && <OutsideCoverageTag />}
                      <EvidencePill evidence={view.evidence} compact />
                      {view.evidence.openNow === true && <span className="tag open">Open now</span>}
                      {view.evidence.openNow === false && <span className="tag closed">Closed now</span>}
                      {view.evidence.openNow === null && <span className="tag unknown">Open now unconfirmed</span>}
                  {view.place.category === 'popos' && /open at all times|accessible at all times/i.test(String(view.resource?.details.cityHours ?? '')) && <span className="tag free">City-listed all-hours</span>}
                      {view.resource?.cost?.kind === 'free' && <span className="tag free">Free</span>}
                      {view.isNearTransit && <span className="tag transit">Near Muni</span>}
                      {freshCheck && checkedAt && <span className="tag survey">Checked {formatDate(checkedAt)}</span>}
                    </span>
                  </span>
                </button>
                <div className="nearby-actions">
                  {surveyMode && (
                    <button
                      type="button"
                      className={`button tiny ${freshCheck ? 'ghost' : 'primary'}`}
                      disabled={freshCheck}
                      onClick={() => void recordCheck(view)}
                    >
                      {freshCheck ? '✓ Checked' : 'Check here'}
                    </button>
                  )}
                  <button type="button" className="button primary tiny" onClick={() => actions.startRouteTo(view.place)}>
                    GO
                  </button>
                  <button
                    type="button"
                    className="button ghost tiny"
                    onClick={() => {
                      actions.setFilter({ categories: [view.place.category], maxWalkMinutes: 20 });
                      actions.notify(`Showing other ${CATEGORY_BY_ID.get(view.place.category)?.label.toLowerCase()} places within a 20-minute walk. Alternatives are possible destinations, not guarantees.`);
                    }}
                  >
                    Alternatives
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="coverage-foot">
        Sorted by straight-line distance from {state.reference.label}. No popularity, sponsorship or engagement ranking.
        Distances are not walking routes.
      </p>
    </div>
  );
}

export function NearbySummary() {
  const { state, actions } = useStore();
  const closest = useMemo(() => nearbyViews(state, dataset).slice(0, 3), [
    state.filters,
    state.reference,
    state.saved,
  ]);
  return (
    <div className="sheet-summary">
      <div className="summary-head">
        <div>
          <p className="eyebrow">Nearby</p>
          <h2>
            {closest.length === 0
              ? 'Nothing passes the current conditions'
              : `${closest.length} of the closest places`}
          </h2>
        </div>
        <button type="button" className="button ghost small" onClick={() => actions.setWorkspace('nearby')}>
          See all
        </button>
      </div>
      {closest.length > 0 ? (
        <ul className="summary-list">
          {closest.map((view) => {
            const def = CATEGORY_BY_ID.get(view.place.category);
            const outsideCoverage = outsideCoverageInfo(view.place.geometry.coordinates, COVERAGE_BBOX);
            return (
              <li key={view.place.id}>
                <button type="button" onClick={() => actions.selectPlace(view.place.id)}>
                  <span className="summary-mark" style={{ background: def?.color }} />
                  <span>
                    <strong>{view.place.name}</strong>
                    {outsideCoverage && <OutsideCoverageTag />}
                    <span className="muted small">
                      {formatDistance(view.distanceMeters, state.settings.units)} · {view.walkMinutes} min
                    </span>
                  </span>
                  <span className="summary-status">{view.evidence.openNow === true ? 'Open now' : view.evidence.canClaimOpen ? 'Closed now' : 'Unconfirmed'}</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="muted small">Loosen the filters or move the reference point. An empty list is not evidence that no services exist.</p>
      )}
    </div>
  );
}
