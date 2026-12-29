import { describe, expect, it } from 'vitest';
import {
  OVERVIEW_MAX_ZOOM,
  OVERVIEW_MIN_ZOOM,
  OVERVIEW_ZOOM_OFFSET,
  overviewZoomFor,
} from './overview';

describe('overviewZoomFor', () => {
  it('sits behind the main camera so the extent stays inside the frame', () => {
    expect(overviewZoomFor(16.2)).toBeCloseTo(16.2 - OVERVIEW_ZOOM_OFFSET, 5);
    expect(overviewZoomFor(15)).toBeCloseTo(15 - OVERVIEW_ZOOM_OFFSET, 5);
  });

  it('never drops below the range the street extract can draw', () => {
    expect(overviewZoomFor(12)).toBe(OVERVIEW_MIN_ZOOM);
    expect(overviewZoomFor(0)).toBe(OVERVIEW_MIN_ZOOM);
  });

  it('never rises so far that the extent rectangle fills the widget', () => {
    expect(overviewZoomFor(22)).toBe(OVERVIEW_MAX_ZOOM);
  });

  it('falls back to the widest view when the camera has no usable zoom', () => {
    expect(overviewZoomFor(Number.NaN)).toBe(OVERVIEW_MIN_ZOOM);
    expect(overviewZoomFor(Number.POSITIVE_INFINITY)).toBe(OVERVIEW_MIN_ZOOM);
  });
});
