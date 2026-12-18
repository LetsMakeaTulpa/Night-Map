import { BuildingPhoto } from '../buildings/BuildingPhoto';
import { useStore } from '../../state/store';
import type { ComposeTarget } from '../fieldnotes/FieldnoteComposer';

export interface ExternalLocation {
  label: string;
  detail: string;
  coordinates: [number, number];
}

export function ExternalPlaceInspector({
  location,
  onClose,
  onComposeNote,
}: {
  location: ExternalLocation;
  onClose: () => void;
  onComposeNote: (target: ComposeTarget) => void;
}) {
  const { actions } = useStore();
  const [longitude, latitude] = location.coordinates;
  const osmUrl = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=18/${latitude}/${longitude}`;

  return (
    <article className="inspector external-place" aria-label="Selected location details">
      <header className="inspector-head">
        <div className="inspector-title">
          <div className="category-mark" aria-hidden="true">⌖</div>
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
        <div className="meta-row">
          <dt>Coordinates</dt>
          <dd>{latitude.toFixed(5)}, {longitude.toFixed(5)}</dd>
        </div>
        <div className="meta-row">
          <dt>Evidence</dt>
          <dd>Geographic lookup only; no service verification attached.</dd>
        </div>
      </dl>

      <div className="secondary-actions">
        <a className="link-button" href={osmUrl} target="_blank" rel="noreferrer noopener">
          Open in OpenStreetMap
        </a>
      </div>
    </article>
  );
}
