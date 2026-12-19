import { useEffect, useMemo, useState } from 'react';
import {
  fetchLocationPhotos,
  type LocationPhoto,
  type LocationPhotoResult,
  type PhotoSourceId,
} from '../../services/location-photos';
import { KARTAVIEW_RADIUS_METRES } from '../../services/kartaview';
import { COMMONS_RADIUS_METRES } from '../../services/wikimedia';
import { formatDate } from '../../domain/status';
import { formatDistance } from '../../domain/geo';
import { useStore } from '../../state/store';

type Status = 'unlocated' | 'loading' | 'ready' | 'empty' | 'error';

/**
 * Multi-source public photography for a place, address or building dossier.
 *
 * KartaView and Wikimedia Commons are both crowd-sourced. Their geotags show
 * where the camera was, which is not proof that the photo shows the selected
 * place. Every image keeps its source, creator, licence, capture date and
 * distance, and the card never calls a nearby street photo an exact photo.
 */
export function BuildingPhoto({
  address,
  coordinates,
  testId = 'building-photo',
}: {
  address: string;
  coordinates: [number, number] | null;
  testId?: string;
}) {
  const { state } = useStore();
  const [result, setResult] = useState<LocationPhotoResult | null>(null);
  const [status, setStatus] = useState<Status>(coordinates ? 'loading' : 'unlocated');
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | PhotoSourceId>('all');
  const [index, setIndex] = useState(0);
  const [brokenIds, setBrokenIds] = useState<string[]>([]);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!coordinates) {
      setStatus('unlocated');
      setResult(null);
      return;
    }
    const controller = new AbortController();
    setStatus('loading');
    setError(null);
    setResult(null);
    setFilter('all');
    setIndex(0);
    setBrokenIds([]);
    fetchLocationPhotos(coordinates, { signal: controller.signal })
      .then((next) => {
        if (controller.signal.aborted) return;
        setResult(next);
        const allFailed = next.sources.length > 0 && next.sources.every((source) => source.status === 'error');
        if (next.photos.length) {
          setStatus('ready');
        } else if (allFailed) {
          setStatus('error');
          setError(next.sources.map((source) => `${source.name}: ${source.error}`).join(' · '));
        } else {
          setStatus('empty');
        }
      })
      .catch((err: Error) => {
        if (controller.signal.aborted) return;
        setStatus('error');
        setError(err.message);
      });
    return () => controller.abort();
  }, [coordinates, retry]);

  const visible = useMemo<LocationPhoto[]>(() => {
    if (!result) return [];
    return result.photos.filter((photo) => filter === 'all' || photo.source === filter);
  }, [result, filter]);

  useEffect(() => {
    setIndex(0);
  }, [filter]);

  const current = visible.length ? visible[Math.min(index, visible.length - 1)] : null;
  const captured = current?.capturedAt ? formatDate(new Date(current.capturedAt).toISOString()) : null;
  const broken = current ? brokenIds.includes(current.id) : false;
  const sourceErrors = result?.sources.filter((source) => source.status === 'error') ?? [];
  const safeIndex = visible.length ? Math.min(index, visible.length - 1) : 0;

  const selectSource = (next: 'all' | PhotoSourceId) => {
    if (!result) return;
    const count = next === 'all'
      ? result.photos.length
      : result.photos.filter((photo) => photo.source === next).length;
    if (count === 0) return;
    setFilter(next);
  };

  return (
    <figure
      className="dossier-photo"
      data-testid={testId}
      data-photo-source={current?.source ?? undefined}
      data-photo-match={current?.match ?? undefined}
      aria-label={`Public photos near ${address}`}
    >
      <div className="dossier-photo-frame">
        {status === 'ready' && current ? (
          broken ? (
            <div className="dossier-photo-message" role="status">
              <CameraIcon />
              <strong>Preview did not load</strong>
              <span>The image from {current.sourceName} could not be displayed. Open the source page instead.</span>
              <a className="link-button" href={current.pageUrl} target="_blank" rel="noreferrer noopener">
                Open source page
              </a>
            </div>
          ) : (
            <>
              <img
                src={current.imageUrl}
                alt={`Public photo from ${current.sourceName} ${
                  current.match === 'at_coordinates' ? 'geotagged at' : 'nearby'
                } ${address}, captured ${captured ?? 'at an unknown date'}`}
                loading="lazy"
                decoding="async"
                onError={() => setBrokenIds((ids) => (ids.includes(current.id) ? ids : [...ids, current.id]))}
              />
              <span className="dossier-photo-kind">{current.sourceName}</span>
            </>
          )
        ) : status === 'loading' ? (
          <div className="dossier-photo-message" role="status">
            <CameraIcon />
            <strong>Looking for public photos</strong>
            <span>
              Searching KartaView ({KARTAVIEW_RADIUS_METRES} m) and Wikimedia Commons ({COMMONS_RADIUS_METRES} m)…
            </span>
          </div>
        ) : (
          <div className="dossier-photo-message">
            <CameraIcon />
            <strong>
              {status === 'unlocated'
                ? 'No photo location'
                : status === 'error'
                  ? 'Photo sources unavailable'
                  : 'No public photo nearby'}
            </strong>
            <span>
              {status === 'unlocated'
                ? 'This location has no usable coordinates, so nearby public imagery cannot be searched.'
                : status === 'error'
                  ? error
                  : `Neither KartaView (${KARTAVIEW_RADIUS_METRES} m) nor Wikimedia Commons (${COMMONS_RADIUS_METRES} m) has a public photo here. Coverage is crowd-sourced and incomplete.`}
            </span>
            {status === 'error' ? (
              <button type="button" className="link-button" onClick={() => setRetry((value) => value + 1)}>
                Try again
              </button>
            ) : status === 'empty' && coordinates ? (
              <span className="dossier-photo-controls">
                <a
                  className="link-button"
                  href={`https://kartaview.org/map/@${coordinates[1]},${coordinates[0]},17z`}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  Check KartaView
                </a>
                <a
                  className="link-button"
                  href={`https://commons.wikimedia.org/w/index.php?search=&title=Special:MediaSearch&type=image&search=${encodeURIComponent(address)}`}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  Search Commons
                </a>
              </span>
            ) : null}
          </div>
        )}
      </div>

      {status === 'ready' && result && result.photos.length > 0 && (
        <div className="dossier-photo-sources" role="group" aria-label="Photo sources">
          <button
            type="button"
            className={`dossier-photo-source-chip ${filter === 'all' ? 'is-active' : ''}`}
            aria-pressed={filter === 'all'}
            onClick={() => selectSource('all')}
          >
            All {result.photos.length}
          </button>
          {result.sources.map((source) => (
            <button
              key={source.source}
              type="button"
              className={`dossier-photo-source-chip ${filter === source.source ? 'is-active' : ''}`}
              aria-pressed={filter === source.source}
              disabled={source.count === 0}
              onClick={() => selectSource(source.source)}
            >
              {source.name} {source.count}
            </button>
          ))}
        </div>
      )}

      {status === 'ready' && current && (
        <figcaption>
          <span className="dossier-photo-label">
            {current.match === 'at_coordinates' ? 'Public photo · geotag at this point' : 'Public photo · nearby'}
          </span>
          <span>
            {captured ? `Captured ${captured}` : 'Capture date not stated in the source'}
            {' · '}
            {formatDistance(current.distanceMeters, state.settings.units)} away
          </span>
          <span>
            {current.match === 'at_coordinates'
              ? 'Geotag match only — not proof the photo shows this exact place.'
              : 'May show a neighbouring frontage; check the capture date and distance.'}
          </span>
          <span className="dossier-photo-credit">
            {current.author ? `© ${current.author}` : 'Unknown author — see the source page'}{' '}
            ·{' '}
            {current.licenseUrl ? (
              <a href={current.licenseUrl} target="_blank" rel="noreferrer noopener">
                {current.license ?? 'licence not stated'}
              </a>
            ) : (
              current.license ?? 'licence not stated'
            )}{' '}
            ·{' '}
            <a href={current.pageUrl} target="_blank" rel="noreferrer noopener">
              {current.sourceName}
            </a>
          </span>
          <div className="dossier-photo-controls">
            <button
              type="button"
              className="icon-button"
              onClick={() => setIndex((value) => (value - 1 + visible.length) % visible.length)}
              disabled={visible.length < 2}
              aria-label="Previous nearby photo"
            >
              ←
            </button>
            <span>
              {safeIndex + 1} / {visible.length}
            </span>
            <button
              type="button"
              className="icon-button"
              onClick={() => setIndex((value) => (value + 1) % visible.length)}
              disabled={visible.length < 2}
              aria-label="Next nearby photo"
            >
              →
            </button>
            <a
              className="link-button"
              href={current.fullUrl ?? current.pageUrl}
              target="_blank"
              rel="noreferrer noopener"
            >
              Open
            </a>
          </div>
        </figcaption>
      )}

      {sourceErrors.length > 0 && status !== 'error' && (
        <p className="dossier-photo-warning muted small" role="status">
          {sourceErrors
            .map((source) => `${source.name} could not be checked (${source.error ?? 'no response'}).`)
            .join(' ')}
        </p>
      )}
    </figure>
  );
}

function CameraIcon() {
  return (
    <svg className="dossier-photo-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 7.5h3.2l1.4-2h6.8l1.4 2H20v11H4z" />
      <circle cx="12" cy="13" r="3.4" />
    </svg>
  );
}
