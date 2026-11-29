import { expect, test, type Page } from '@playwright/test';
import { openMap } from './helpers';

interface FeedPayload {
  features: { properties: { kind: string }; geometry: { coordinates: [number, number] } }[];
}

interface TappedFeature {
  kind: string;
  lat: number;
  lon: number;
}

async function toggleLayer(page: Page, name: RegExp) {
  await page.getByRole('button', { name: 'Layers', exact: true }).first().click();
  await page.locator('.layer-item').filter({ hasText: name }).first().locator('.switch-track').click();
  await page.getByRole('button', { name: 'Close layers' }).click();
}

/**
 * Clicks a feature the renderer can actually hit, and returns its kind. The
 * feature is chosen from the current source and, when a narrow time window has
 * left every call outside the camera, the map is centred on one first so a miss
 * remains a real failure rather than a flaky click at an empty pixel.
 */
async function clickIncident(page: Page, feed: 'calls' | 'cases311'): Promise<TappedFeature> {
  const response = await page.request.get(`/incidents/${feed}.json`);
  const payload = (await response.json()) as FeedPayload;
  const target = await page.evaluate(
    ({ features, feed }) => {
      const map = (
        window as unknown as {
          __nightmap?: {
            getCanvas(): HTMLCanvasElement;
            getCenter(): { lng: number; lat: number };
            getZoom(): number;
            jumpTo(options: { center: [number, number]; zoom: number }): void;
            project(coordinates: [number, number]): { x: number; y: number };
            queryRenderedFeatures(point: [number, number], options: { layers: string[] }): unknown[];
            querySourceFeatures(id: string): { properties?: Record<string, unknown>; geometry: { coordinates: [number, number] } }[];
          };
        }
      ).__nightmap;
      if (!map) return null;
      const layerId = feed === 'calls' ? 'calls-recent' : 'cases-311';
      const sourceId = feed === 'calls' ? 'callsRecent' : 'cases311';
      const sourceFeatures = map.querySourceFeatures(sourceId);
      const pool = sourceFeatures.length
        ? sourceFeatures.map((feature) => ({ properties: { kind: String(feature.properties?.kind ?? '') }, geometry: feature.geometry }))
        : features;
      const rect = map.getCanvas().getBoundingClientRect();
      const center = map.getCenter();
      const distance = (point: { x: number; y: number }) =>
        Math.abs(point.x - rect.width / 2) + Math.abs(point.y - rect.height / 2);
      const projected = pool
        .map((feature) => {
          const point = map.project(feature.geometry.coordinates);
          return {
            kind: feature.properties.kind,
            lat: feature.geometry.coordinates[1],
            lon: feature.geometry.coordinates[0],
            x: point.x,
            y: point.y,
            screenDistance: Math.abs(feature.geometry.coordinates[0] - center.lng) + Math.abs(feature.geometry.coordinates[1] - center.lat),
          };
        });
      // Stay clear of the status strip at the top and the bottom sheet on a phone.
      const candidates = projected
        .filter((point) => point.x > 40 && point.y > 110 && point.x < rect.width - 40 && point.y < rect.height - 150)
        .sort((a, b) => distance(a) - distance(b));
      for (const candidate of candidates) {
        if (map.queryRenderedFeatures([candidate.x, candidate.y], { layers: [layerId] }).length > 0) {
          return { ...candidate, left: rect.left, top: rect.top, recentered: false };
        }
      }
      // A narrow window can leave every rendered call outside the current
      // camera. Centre on the nearest one and click it there.
      const fallback = [...projected].sort((a, b) => a.screenDistance - b.screenDistance)[0];
      if (!fallback) return null;
      map.jumpTo({ center: [fallback.lon, fallback.lat], zoom: Math.max(map.getZoom(), 14) });
      const point = map.project([fallback.lon, fallback.lat]);
      return { ...fallback, x: point.x, y: point.y, left: rect.left, top: rect.top, recentered: true };
    },
    { features: payload.features, feed },
  );
  expect(target, `no rendered ${feed} feature could be clicked`).not.toBeNull();
  let point = { x: target!.x, y: target!.y, left: target!.left, top: target!.top };
  if (target!.recentered) {
    await page.waitForTimeout(350);
    point = await page.evaluate(
      ({ lon, lat }) => {
        const map = (
          window as unknown as {
            __nightmap?: {
              getCanvas(): HTMLCanvasElement;
              project(coordinates: [number, number]): { x: number; y: number };
            };
          }
        ).__nightmap;
        if (!map) return { x: 0, y: 0, left: 0, top: 0 };
        const projected = map.project([lon, lat]);
        const rect = map.getCanvas().getBoundingClientRect();
        return { x: projected.x, y: projected.y, left: rect.left, top: rect.top };
      },
      { lon: target!.lon, lat: target!.lat },
    );
  }
  await page.mouse.click(point.left + point.x, point.top + point.y);
  return { kind: target!.kind, lat: target!.lat, lon: target!.lon };
}

test.describe('Scenario K — reported activity, honestly labelled', () => {
  test('calls load only when asked, blink, and open a card that states its limits', async ({ page }) => {
    const fetched: string[] = [];
    page.on('request', (request) => {
      // Only the data files: the module path /src/features/incidents/ also contains
      // the word, and counting a component import would be a false positive.
      if (/\/incidents\/[a-z0-9]+\.json$/.test(request.url())) fetched.push(request.url());
    });

    await openMap(page);
    // Nothing is fetched behind the user's back: the layer is off by default.
    expect(fetched).toEqual([]);

    await toggleLayer(page, /Dispatched calls/);
    await expect.poll(() => fetched.length, { timeout: 30_000 }).toBeGreaterThan(0);
    await expect(page.getByTestId('calls-status')).toContainText(/dispatched calls/);
    await expect(page.getByTestId('calls-status')).toContainText(/published snapshot/);

    // The alert pulse is really animated, not a static ring with a nice name.
    const samples = await page.evaluate(async () => {
      const map = (
        window as unknown as {
          __nightmap?: { getPaintProperty(layer: string, name: string): unknown };
        }
      ).__nightmap;
      const seen: string[] = [];
      for (let i = 0; i < 6; i += 1) {
        seen.push(String(map?.getPaintProperty('calls-pulse', 'circle-stroke-opacity')));
        await new Promise((resolve) => setTimeout(resolve, 420));
      }
      return seen;
    });
    expect(new Set(samples).size).toBeGreaterThan(1);

    await page.getByRole('button', { name: 'Map legend' }).click();
    const legend = page.getByRole('dialog', { name: 'Map legend' });
    await expect(legend.getByText(/These are published City reports, not a live feed/)).toBeVisible();
    await expect(legend.getByText(/Active means open in the snapshot/)).toBeVisible();
    await expect(legend.getByText(/Around 40 m of position is all that is kept/)).toBeVisible();
    await page.getByRole('button', { name: 'Map legend' }).click();

    const tapped = await clickIncident(page, 'calls');
    const card = page.getByTestId('incident-card');
    await expect(card).toBeVisible();
    await expect(card).toContainText('Dispatched call');
    // Several calls can share one snapped position, so the card is checked
    // against the place that was tapped, not against one exact record.
    await expect(card).toContainText(`${tapped.lat.toFixed(4)}, ${tapped.lon.toFixed(4)}`);
    await expect(card).toContainText(/not live 911/);
    await expect(card).toContainText(/snapped to about 40 m/);
    await expect(card).toContainText(/street addresses and free-text details are not stored/);
  });

  test('311 requests load on their own layer and any plotted feature can be routed to', async ({ page }) => {
    await openMap(page);
    await toggleLayer(page, /311 service requests/);
    await expect(page.getByTestId('cases311-status')).toContainText(/311 cases/);
    await expect
      .poll(
        async () =>
          page.evaluate(() => {
            const map = (
              window as unknown as { __nightmap?: { querySourceFeatures(id: string): unknown[] } }
            ).__nightmap;
            return map?.querySourceFeatures('cases311').length ?? 0;
          }),
        { timeout: 30_000 },
      )
      .toBeGreaterThan(0);

    const tapped = await clickIncident(page, 'cases311');
    const card = page.getByTestId('incident-card');
    await expect(card).toContainText('311 request');
    await expect(card).toContainText(`${tapped.lat.toFixed(4)}, ${tapped.lon.toFixed(4)}`);

    // Routing is for what is on the map, not only for place records: the card
    // hands the feature to the route planner as a stop.
    await card.getByTestId('incident-route').click();
    await expect(card).toBeHidden();
    const stop = page.locator('.stop-row').filter({ hasText: tapped.lon.toFixed(4) }).first();
    await expect(stop).toBeVisible();
    await expect(stop).toContainText(tapped.lat.toFixed(4));
  });

  test('dispatched calls narrow by type and window, with active and closed counts', async ({ page }) => {
    await openMap(page);
    await toggleLayer(page, /Dispatched calls/);
    await expect(page.getByTestId('calls-status')).toContainText(/active, \d+ closed/);

    await page.getByRole('button', { name: 'Layers', exact: true }).first().click();
    const callsRow = page.locator('.layer-item').filter({ hasText: /Dispatched calls/ }).first();
    const type = callsRow.getByLabel('Dispatched-call type');
    await expect(type).toBeVisible();
    await expect(callsRow.getByRole('button', { name: '15 min' })).toBeVisible();
    await expect(callsRow.getByRole('button', { name: '2 hours' })).toBeVisible();
    await expect(callsRow.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-pressed', 'true');

    await type.selectOption('other');
    await expect
      .poll(
        async () =>
          page.evaluate(() => {
            const map = (
              window as unknown as {
                __nightmap?: { querySourceFeatures(id: string): { properties?: Record<string, unknown> }[] };
              }
            ).__nightmap;
            const features = map?.querySourceFeatures('callsRecent') ?? [];
            return features.length > 0 && features.every((feature) => feature.properties?.bucket === 'other');
          }),
        { timeout: 30_000 },
      )
      .toBe(true);

    await callsRow.getByRole('button', { name: '15 min' }).click();
    await expect(callsRow.getByRole('button', { name: '15 min' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Close layers' }).click();
    await expect(page.getByTestId('calls-status')).toContainText('0 dispatched calls');
    await expect(page.getByTestId('calls-status')).toContainText('0 active, 0 closed');
  });

  test('the drawer states what these layers are, and the preset is named plainly', async ({ page }) => {
    await openMap(page);
    await page.getByRole('button', { name: 'Layers', exact: true }).first().click();

    const callsRow = page.locator('.layer-item').filter({ hasText: /Dispatched calls/ }).first();
    await expect(callsRow).toContainText(/withholds sensitive calls/);
    await expect(callsRow).toContainText(/no audio/);
    await expect(callsRow).toContainText(/Active calls have no close time/);
    await expect(callsRow).toContainText('offline after first use');

    const casesRow = page.locator('.layer-item').filter({ hasText: /311 service requests/ }).first();
    await expect(casesRow).toContainText(/excluded before publication/);

    await page.locator('.preset', { hasText: 'Reported activity' }).click();
    await expect(callsRow.locator('input[type=checkbox]')).toBeChecked();
    await expect(casesRow.locator('input[type=checkbox]')).toBeChecked();
  });
});
