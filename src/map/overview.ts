/**
 * Camera rules for the orientation minimap.
 *
 * The minimap is a fraction of the map's width, so it has to sit a few zoom
 * levels behind the main camera for the current extent to stay inside its frame.
 * Clamping both ends keeps it inside the range the bundled street extract can
 * actually draw: below that it would show an empty city, and above it the extent
 * box would cover the whole widget.
 */

/**
 * The widget is roughly a tenth of the map's area, so the camera drops this far
 * to leave the extent box inside the frame with room around it.
 */
export const OVERVIEW_ZOOM_OFFSET = 3.6;

/** The extract is tiled from z10; this is the widest view it can fill. */
export const OVERVIEW_MIN_ZOOM = 10.6;

/** Above this the extent rectangle swallows the widget. */
export const OVERVIEW_MAX_ZOOM = 13.2;

export function overviewZoomFor(mapZoom: number): number {
  if (!Number.isFinite(mapZoom)) return OVERVIEW_MIN_ZOOM;
  return Math.min(OVERVIEW_MAX_ZOOM, Math.max(OVERVIEW_MIN_ZOOM, mapZoom - OVERVIEW_ZOOM_OFFSET));
}
