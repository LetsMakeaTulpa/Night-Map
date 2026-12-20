import { BuildingPhoto } from '../buildings/BuildingPhoto';
import { useStore } from '../../state/store';
import { MetaRow } from '../ui';
import type { ComposeTarget } from '../fieldnotes/FieldnoteComposer';
import { dataset } from '../../data';
import { nearestPlaces } from '../../domain/nearby';
import { CATEGORY_BY_ID } from '../../domain/categories';
import { formatDistance } from '../../domain/geo';

export interface ExternalLocation {
  label: string;
  detail: string;
  coordinates: [number, number];
}

/** How far a verified Night Map record may sit from a lookup result and still be listed. */
const NEARBY_RECORD_RADIUS_M = 300;

export function ExternalPlaceInspector({
  location,
  onClose,
  onComposeNote,
}: {
  location: ExternalLocation;
  onClose: () => void;
  onComposeNote: (target: ComposeTarget) => void;
}) {
  const { state, actions } = useStore();
  const [longitude, latitude] = location.coordinates;
  const osmUrl = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=18/${latitude}/${longitude}`;
  const nearby = nearestPlaces(dataset.data.places, location.coordinates, {
    withinMeters: NEARBY_RECORD_RADIUS_M,
    limit: 4,
  });

  return (
    <article className="inspector external-place" aria-label="Selected location details">
      <header className="inspector-head">
        <div className="inspector-title">
          <span className="hit-kind hit-street" aria-hidden="true">MAP</span>
          <div>
            <p className="eyebrow">Address / map lookup</p>
            <h2>{location.label}</h2>
          </div>
        </div>
        <button type="button" className="icon-button close" onClick={onClose} aria-label="Close location details">
          ×
        </button>
        <p className="inspector-address">{location.detail || 'Location result outside the installed Night Map index'}</p>
        <div className="inspector-status">
          <span className="evidence-pill tone-unknown">Not a verified resource record</span>
        </div>
      </header>

      <div className="primary-actions" role="group" aria-label="Location actions">
        <button
          type="button"
          className="button primary"
          onClick={() => {
            actions.selectExternal(null);
            actions.routeToPoint(location.label, location.coordinates);
          }}
        >
          GO
        </button>
        <button
          type="button"
          className="button"
          onClick={() => onComposeNote({
            placeId: null,
            placeName: location.label,
            coordinates: location.coordinates,
          })}
        >
          Add private note
        </button>
      </div>

      <BuildingPhoto
        address={location.label}
        coordinates={location.coordinates}
        testId="external-place-photo"
      />

      <p className="notice">
        This is a map or geocoder result, not a verified Night Map service listing. No opening hours, public access,
        eligibility, occupancy or safety status is established by this result. Nearby imagery may show another
        frontage; check the capture date and distance.
      </p>

      <dl className="meta-table">
        <MetaRow label="Coordinates">{latitude.toFixed(5)}, {longitude.toFixed(5)}</MetaRow>
        <MetaRow label="Evidence">Geographic lookup only; no service verification attached.</MetaRow>
      </dl>

      <section className="related-places" aria-label="Night Map records near here">
        <h3>Night Map records near here</h3>
        {nearby.length > 0 ? (
          <ul className="related-list">
            {nearby.map(({ place, distanceMeters }) => (
              <li key={place.id}>
                <button type="button" className="link-button" onClick={() => actions.selectPlace(place.id)}>
                  {place.name}
                </button>
                <span className="muted small">
                  {' '}
                  · {CATEGORY_BY_ID.get(place.category)?.label ?? place.category} ·{' '}
                  {formatDistance(distanceMeters, state.settings.units)} straight line
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted small">
            No installed Night Map record within {NEARBY_RECORD_RADIUS_M} m. The index covers a central slice of the
            city, so this is not evidence that nothing is here.
          </p>
        )}
        <p className="muted small">
          Installed records only. Each one opens its own dossier with its own evidence; this lookup adds none.
        </p>
      </section>

      <div className="secondary-actions">
        <a className="link-button" href={osmUrl} target="_blank" rel="noreferrer noopener">
          Open in OpenStreetMap
        </a>
      </div>
    </article>
  );
}
