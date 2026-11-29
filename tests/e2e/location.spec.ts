import { expect, test, type Page } from '@playwright/test';
import { openMap } from './helpers';

interface MapWindow {
  __nightmap?: {
    getCenter(): { lng: number; lat: number };
    isMoving(): boolean;
  };
}

async function centre(page: Page) {
  return page.evaluate(() => {
    const map = (window as unknown as MapWindow).__nightmap;
    return map ? { lng: map.getCenter().lng, lat: map.getCenter().lat } : null;
  });
}

interface GpsWindow {
  __gpsWatch?: {
    error: PositionErrorCallback;
  };
  __gpsCleared?: number;
}

async function emitGpsError(page: Page, code: 1 | 2 | 3) {
  await page.evaluate((errorCode) => {
    const watch = (window as unknown as GpsWindow).__gpsWatch;
    watch?.error({
      code: errorCode,
      message: 'test geolocation error',
      PERMISSION_DENIED: 1,
      POSITION_UNAVAILABLE: 2,
      TIMEOUT: 3,
    } as unknown as GeolocationPositionError);
  }, code);
}

async function expectCentreNear(page: Page, lng: number, lat: number) {
  await expect
    .poll(
      async () => {
        const current = await centre(page);
        return current ? Math.abs(current.lng - lng) + Math.abs(current.lat - lat) : 1;
      },
      { timeout: 30_000 },
    )
    .toBeLessThan(0.001);
}

test.describe('GPS follow', () => {
  test('a transient reading keeps the lock and warns once; denied permission releases it', async ({ page }) => {
    await page.addInitScript(() => {
      const geolocation = navigator.geolocation;
      const scope = window as unknown as GpsWindow;
      Object.defineProperty(geolocation, 'watchPosition', {
        configurable: true,
        value: (success: PositionCallback, error: PositionErrorCallback) => {
          scope.__gpsWatch = { success, error };
          return 424242;
        },
      });
      Object.defineProperty(geolocation, 'clearWatch', {
        configurable: true,
        value: (id: number) => {
          scope.__gpsCleared = id;
        },
      });
    });

    await openMap(page);
    const follow = page.getByRole('button', { name: 'Follow my GPS location' });
    const toast = page.locator('.toast');

    await follow.click();
    await expect(follow).toHaveAttribute('aria-pressed', 'true');

    // A timeout is transient: the watch stays attached and the reader is warned.
    await emitGpsError(page, 3);
    await expect(toast).toContainText('No fix for a moment. The map keeps following as soon as one arrives.');
    await expect(follow).toHaveAttribute('aria-pressed', 'true');

    // Let that warning expire, then send another transient error during the same
    // outage. It must not produce a second warning.
    await expect(toast).toHaveCount(0, { timeout: 6_000 });
    await emitGpsError(page, 2);
    await page.waitForTimeout(500);
    await expect(toast).toHaveCount(0);
    await expect(follow).toHaveAttribute('aria-pressed', 'true');

    // A refused permission is different: it ends the lock and detaches the watch.
    await emitGpsError(page, 1);
    await expect(follow).toHaveAttribute('aria-pressed', 'false');
    await expect(toast).toContainText('Location permission was denied. GPS lock is off.');
    await expect.poll(() => page.evaluate(() => (window as unknown as GpsWindow).__gpsCleared)).toBe(424242);
  });

  test('the visible centre snaps onto each new fix and holds when released', async ({ page, context }) => {
    await context.setGeolocation({ latitude: 37.7775, longitude: -122.4135 });
    await openMap(page);

    const follow = page.getByRole('button', { name: 'Follow my GPS location' });
    await expect(follow).toHaveAttribute('aria-pressed', 'false');

    await follow.click();
    await expect(follow).toHaveAttribute('aria-pressed', 'true');
    await expectCentreNear(page, -122.4135, 37.7775);

    // Later readings move the map without another press: following is live,
    // not a single recentre.
    await context.setGeolocation({ latitude: 37.7795, longitude: -122.4165 });
    await expectCentreNear(page, -122.4165, 37.7795);
    await context.setGeolocation({ latitude: 37.7815, longitude: -122.4195 });
    await expectCentreNear(page, -122.4195, 37.7815);

    // Pressing again releases the map, so a new fix no longer moves it.
    await follow.click();
    await expect(follow).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(() => page.evaluate(() => Boolean((window as unknown as MapWindow).__nightmap?.isMoving()))).toBe(false);
    const held = (await centre(page))!;

    await context.setGeolocation({ latitude: 37.7865, longitude: -122.4235 });
    await page.waitForTimeout(1_500);
    const after = (await centre(page))!;
    expect(Math.abs(after.lng - held.lng) + Math.abs(after.lat - held.lat)).toBeLessThan(0.0005);
  });
});
