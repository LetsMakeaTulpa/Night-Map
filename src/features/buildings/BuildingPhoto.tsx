import { useEffect, useState } from 'react';
import { fetchPlacePhotos, SOURCE_RADII, type PlacePhoto, type SourceOutcome } from '../../services/place-photos';
import { formatDate } from '../../domain/status';
import { formatDistance } from '../../domain/geo';
import { useStore } from '../../state/store';

type Status = 'unlocated' | 'loading' | 'ready' | 'empty' | 'error';

/**
 * Sourced nearby photography for a place or location dossier.
 *
 * Photos come from public, keyless providers (KartaView street-level frames and
 * geotagged Wikimedia Commons files). Each photo keeps its own creator, licence,
 * capture date and distance from the selected location. A geotagged photo is not
 * proof that the frame shows the selected place, so the caption never claims it.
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
  const [photos, setPhotos] = useState<PlacePhoto[]>([]);
  const [sources, setSources] = useState<SourceOutcome[]>([]);
  const [index, setIndex] = useState(0);
  const [status, setStatus] = useState<Status>(coordinates ? 'loading' : 'unlocated');
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!coordinates) {
      setStatus('unlocated');
      setPhotos([]);
      setSources([]);
      return;
    }
    const controller = new AbortController();
    setStatus('loading');
    setError(null);
    fetchPlacePhotos(coordinates, { signal: controller.signal })
      .then((outcome) => {
        if (controller.signal.aborted) return;
        setPhotos(outcome.photos);
        setSources(outcome.sources);
        setIndex(0);
        if (outcome.photos.length > 0) {
          setStatus('ready');
        } else if (outcome.sources.every((source) => source.status === 'error')) {
          setStatus('error');
          setError(
            outcome.sources
              .map((source) => source.error)
              .filter(Boolean)
              .join(' · ') || 'Photo providers could not be reached.',
          );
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

  const current = photos[index] ?? null;
  const captured = current?.capturedAt ? formatDate(current.capturedAt) : null;
  const distanceText =
    current?.distanceMeters === null || current?.distanceMeters === undefined
      ? null
      : formatDistance(current.distanceMeters, state.settings.units);

  return (
    <figure className="dossier-photo" data-testid={testId} aria-label={`Photo near ${address}`}>
      <div className="dossier-photo-frame">
        {status === 'ready' && current ? (
          <>
            <img
              src={current.imageUrl}
              alt={`Photo near ${address} from ${current.sourceLabel}${captured ? `, captured ${captured}` : ', capture date unknown'}`}
              loading="lazy"
              decoding="async"
              onError={() => {
                setStatus('error');
                setError('The photo preview could not be loaded. Try another image or retry.');
              }}
            />
            <span className="dossier-photo-kind">
              {current.kind === 'street_level' ? 'Street-level' : 'Geotagged photo'}
            </span>
          </>
        ) : status === 'loading' ? (
          <div className="dossier-photo-message" role="status">
            <CameraIcon />
            <strong>Looking for a photo</strong>
            <span>Searching public street-level and geotagged photo sources nearby…</span>
          </div>
        ) : (
          <div className="dossier-photo-message">
            <CameraIcon />
            <strong>
              {status === 'unlocated'
                ? 'No photo location'
                : status === 'error'
                  ? 'Photo unavailable'
                  : 'No photo nearby'}
            </strong>
            <span>
              {status === 'unlocated'
                ? 'This location has no usable coordinates, so nearby imagery cannot be searched.'
                : status === 'error'
                  ? error
                  : `No public photo was found within ${SOURCE_RADII.kartaview} m (KartaView) or ${SOURCE_RADII.wikimedia_commons} m (Wikimedia Commons). Coverage is crowd-sourced and incomplete.`}
            </span>
            {status === 'error' ? (
              <button type="button" className="link-button" onClick={() => setRetry((value) => value + 1)}>
                Try again
              </button>
            ) : status === 'empty' && coordinates ? (
              <a
                className="link-button"
                href={`https://kartaview.org/map/@${coordinates[1]},${coordinates[0]},17z`}
                target="_blank"
                rel="noreferrer noopener"
              >
                Check KartaView
              </a>
            ) : null}
          </div>
        )}
      </div>

      {status === 'ready' && current && (
        <figcaption>
          <span className="dossier-photo-label">
            {current.kind === 'street_level'
              ? 'Street-level image near this location'
              : 'Geotagged photo near this location'}
          </span>
          {current.creator && <span>Photo: {current.creator}</span>}
          <span>{captured ? `Captured ${captured}` : 'Capture date unknown'}</span>
          <span>
            {distanceText ? `${distanceText} from this location · ` : ''}
            {current.match === 'close'
              ? 'close match — the camera was here, but check that the frame shows this place'
              : 'nearby match — may show a different frontage or street'}
          </span>
          <span className="dossier-photo-credit">
            {current.sourceLabel}:{' '}
            {current.licenseUrl ? (
              <a href={current.licenseUrl} target="_blank" rel="noreferrer noopener">
                {current.license}
              </a>
            ) : (
              current.license
            )}
          </span>
          {sources.length > 0 && (
            <span className="dossier-photo-sources">
              Sources checked:{' '}
              {sources
                .map((source) =>
                  source.status === 'error'
                    ? `${source.label} unavailable`
                    : `${source.label} — ${source.count} within ${source.radiusMeters} m`,
                )
                .join(' · ')}
            </span>
          )}
          <div className="dossier-photo-controls">
            <button
              type="button"
              className="icon-button"
              onClick={() => setIndex((value) => (value - 1 + photos.length) % photos.length)}
              disabled={photos.length < 2}
              aria-label="Previous nearby photo"
            >
              ←
            </button>
            <span>
              {index + 1} / {photos.length}
            </span>
            <button
              type="button"
              className="icon-button"
              onClick={() => setIndex((value) => (value + 1) % photos.length)}
              disabled={photos.length < 2}
              aria-label="Next nearby photo"
            >
              →
            </button>
            <a className="link-button" href={current.pageUrl} target="_blank" rel="noreferrer noopener">
              Open source
            </a>
          </div>
        </figcaption>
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
