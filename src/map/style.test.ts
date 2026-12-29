import { describe, expect, it } from 'vitest';
import { buildOverviewStyle, buildStyle } from './style';

// The minimap is the one map surface a reader sees on every screen, so it must
// not depend on a server this project does not run.
const remoteUrls = (style: ReturnType<typeof buildOverviewStyle>): string[] => {
  const found: string[] = [];
  const visit = (value: unknown) => {
    if (typeof value === 'string') {
      if (/^https?:\/\//i.test(value)) found.push(value);
      return;
    }
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (value && typeof value === 'object') Object.values(value).forEach(visit);
  };
  visit(style);
  return found;
};

describe('buildOverviewStyle', () => {
  it('draws the bundled land, green, water and street geometry', () => {
    const style = buildOverviewStyle();
    const ids = (style.layers ?? []).map((layer) => layer.id);
    expect(ids).toContain('overview-green');
    expect(ids).toContain('overview-water');
    expect(ids).toContain('overview-coastline');
    expect(ids).toContain('overview-roads');
    expect(Object.keys(style.sources ?? {})).toEqual(
      expect.arrayContaining(['roads', 'green', 'water', 'coastline']),
    );
  });

  it('keeps the streets on the same pre-tiled source as the main map', () => {
    const style = buildOverviewStyle();
    const roads = style.sources?.roads as { type: string; tiles?: string[] };
    expect(roads.type).toBe('vector');
    expect(roads.tiles?.[0]).toContain('/basemap/roads/{z}/{x}/{y}.pbf');
  });

  it('requests no third-party basemap and no glyphs', () => {
    const style = buildOverviewStyle();
    expect(style.glyphs).toBeUndefined();
    expect(remoteUrls(style)).toEqual([]);
  });

  it('scales its street widths across the zoom range the minimap shows', () => {
    const style = buildOverviewStyle();
    const roads = (style.layers ?? []).find((layer) => layer.id === 'overview-roads');
    expect(roads?.type).toBe('line');
    const width = roads?.type === 'line' ? roads.paint?.['line-width'] : undefined;
    expect(JSON.stringify(width)).toContain('"zoom"');
  });

  it('leaves the main map on its own style', () => {
    expect(buildStyle().name).toBe('Night Map — nocturne');
  });
});
