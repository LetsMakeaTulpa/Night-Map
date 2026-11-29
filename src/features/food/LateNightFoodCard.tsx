import { useStore } from '../../state/store';
import { formatHours, type LateNightFoodMeta, type LateNightFoodVenue } from '../../data/late-night-food';

interface LateNightFoodCardProps {
  venue: LateNightFoodVenue;
  meta: LateNightFoodMeta;
  onClose: () => void;
}

function formatSnapshot(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'an unrecorded date';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * The information card for a permitted late-night food spot.
 *
 * It shows the vendor, the spot and the permitted days and hours, then says
 * plainly that a permit schedule is not a live opening. There is no logo, no
 * photography and no claim the truck is there tonight.
 */
export function LateNightFoodCard({ venue, meta, onClose }: LateNightFoodCardProps) {
  const { actions } = useStore();

  return (
    <aside
      className="incident-card food-card"
      role="dialog"
      aria-label="Late-night food permit"
      data-testid="late-night-food-card"
    >
      <div className="incident-card-head">
        <div>
          <p className="eyebrow">Mobile food vendor · City permit</p>
          <h3>{venue.vendor}</h3>
          <span className="food-permit-badge">Permitted hours — not a live opening</span>
        </div>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Close late-night food card">
          ×
        </button>
      </div>

      <dl className="incident-rows">
        <div className="incident-row">
          <dt>Spot</dt>
          <dd>
            {venue.address}
            {venue.locationNote ? <span className="food-location-note">{venue.locationNote}</span> : null}
          </dd>
        </div>
        {venue.food ? (
          <div className="incident-row">
            <dt>Food listed</dt>
            <dd>{venue.food}</dd>
          </div>
        ) : null}
        <div className="incident-row">
          <dt>Permitted</dt>
          <dd>{formatHours(venue.hours)}</dd>
        </div>
        <div className="incident-row">
          <dt>Permit</dt>
          <dd>{venue.permit}</dd>
        </div>
      </dl>

      <p className="food-card-note">
        These are the days and hours the permit allows at this spot. The City does not report whether the vendor set
        up or is trading tonight, and a permit says nothing about the food or the operator.
      </p>

      <div className="incident-actions">
        <button
          type="button"
          className="button small"
          data-testid="late-night-food-route"
          onClick={() => {
            actions.routeToPoint(venue.vendor, venue.coordinates);
            onClose();
          }}
        >
          Route here
        </button>
      </div>

      <details className="incident-source" data-testid="late-night-food-provenance">
        <summary>Where this came from, and where it stops</summary>
        <p>
          <strong>{meta.sourceName}</strong> — dataset <code>{meta.datasetId}</code> from San Francisco Public Works
          via DataSF, the schedule child of the {meta.parentDataset} dataset. This snapshot was taken{' '}
          {formatSnapshot(meta.generatedAt)}; the City last updated the schedule{' '}
          {meta.sourceUpdatedAt ? formatSnapshot(meta.sourceUpdatedAt) : 'on a date it does not publish'}.
        </p>
        <p>{meta.note}</p>
        <ul>
          <li>
            The layer keeps permits whose schedule overlaps {meta.lateNightWindow} inside the {meta.footprint.name}{' '}
            extract. A vendor outside that extract is absent, not closed.
          </li>
          <li>
            The coordinates are the spot named on the permit, not a live position; a truck can move within its
            permitted block.
          </li>
          <li>
            {meta.counts.venues} spots from {meta.counts.sourceRows.toLocaleString()} published schedule rows.
            Nothing beyond the City's own fields is inferred.
          </li>
        </ul>
        <p>
          <a href={meta.sourceUrl} target="_blank" rel="noreferrer noopener">
            Open the source dataset
          </a>
        </p>
      </details>

      <p className="incident-foot">Permitted schedule · snapshot {formatSnapshot(meta.generatedAt)}</p>
    </aside>
  );
}
