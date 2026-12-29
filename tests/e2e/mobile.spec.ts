import { expect, test } from '@playwright/test';

test.describe('mobile field use', () => {
  test('map-first layout with a draggable sheet and quick capture', async ({ page }) => {
    test.skip(test.info().project.name !== 'mobile', 'mobile-only interaction spec');
    await page.goto('/');
    await expect(page.locator('.map-canvas')).toBeVisible();
    await expect(page.locator('.sheet')).toHaveClass(/sheet-collapsed/);
    await expect(page.getByRole('navigation', { name: 'Workspaces' })).toBeVisible();

    const heightBefore = (await page.locator('.sheet').boundingBox())!.height;

    await page.getByRole('navigation', { name: 'Workspaces' }).getByRole('button', { name: 'Nearby' }).click();
    await expect(page.locator('.nearby-row').first()).toBeVisible();
    await expect(page.locator('.sheet')).toHaveClass(/sheet-peek/);

    // Wait for the collapsed → peek height transition so the handle is at its final position.
    await page.locator('.sheet').evaluate(async (el) => {
      await Promise.all(el.getAnimations().map((animation) => animation.finished.catch(() => {})));
    });

    // Drag the handle upward; the sheet snaps to an expanded state.
    const handle = page.locator('.sheet-handle');
    const box = (await handle.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + 8);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, 80, { steps: 12 });
    await page.mouse.up();
    await expect(page.locator('.sheet')).toHaveClass(/sheet-expanded/);
    const heightAfter = (await page.locator('.sheet').boundingBox())!.height;
    expect(heightAfter).toBeGreaterThan(heightBefore);

    // The phone bar no longer carries a Map entry, so the way back to the map is the
    // sheet handle, which collapses from the keyboard as well as by dragging.
    await page.locator('.sheet-handle').press('Enter');
    await expect(page.locator('.sheet')).toHaveClass(/sheet-collapsed/);

    // Notes are reached from the header rather than a floating capture button.
    await page.getByRole('button', { name: 'Field map and notes' }).click();
    await expect(page.getByRole('heading', { name: 'Your observations' })).toBeVisible();

    // Search opens over the map and can be dismissed without losing the map.
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Night Map search panel' })).toBeVisible();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page.locator('.map-canvas')).toBeVisible();

    // Touch targets for the core map controls carry accessible names.
    for (const name of [
      '3D view', 'Toggle satellite imagery', 'Street-level imagery',
      'Realign to my GPS location', 'Layers', 'Map legend', 'Zoom in', 'Zoom out',
    ]) {
      await expect(page.getByRole('button', { name, exact: true }).first()).toBeVisible();
    }

    // Map, Library and Review are not on the phone bar; notes use the header entry.
    const nav = page.getByRole('navigation', { name: 'Workspaces' });
    await expect(nav.getByRole('button', { name: 'Map', exact: true })).toHaveCount(0);
    await expect(nav.getByRole('button', { name: 'Library', exact: true })).toHaveCount(0);
    await expect(nav.getByRole('button', { name: 'Review', exact: true })).toHaveCount(0);
    expect(await nav.locator('button').allInnerTexts()).toEqual([
      'Nearby', 'Messages', 'Field map', 'Routes', 'Buildings', 'Atlas', 'CCTV', 'Radio',
    ]);

    // They are status panels, not players: each states what does not exist.
    await nav.getByRole('button', { name: 'CCTV' }).click();
    await expect(page.getByText('No live feed')).toBeVisible();
    await nav.getByRole('button', { name: 'Radio' }).click();
    await expect(page.getByText('No public audio')).toBeVisible();
    await expect(page.getByText(/encrypted since 2021/)).toBeVisible();

    // Review left the bar as well and keeps a header button beside search.
    await page.getByRole('button', { name: /^Review/ }).click();
    await expect(page.getByRole('heading', { name: 'Review queue' })).toBeVisible();

    // Notes are still reachable: they moved to the header rather than disappearing.
    await page.getByRole('button', { name: 'Field map and notes' }).click();
    await expect(page.getByRole('heading', { name: 'Your observations' })).toBeVisible();
    await expect(page.getByText('No public audio')).toHaveCount(0);
  });

  // The roadmap left the sheet states unverified after the layout change. These
  // numbers are the contract: collapsed is the handle only, peek is the content
  // half, expanded is nearly the screen, and none of them scroll the page.
  for (const viewport of [
    { width: 390, height: 844, name: 'phone' },
    { width: 768, height: 1024, name: 'tablet' },
  ]) {
    test(`sheet states and contained scrolling hold at ${viewport.width}px`, async ({ page }) => {
      test.skip(test.info().project.name !== 'mobile', 'mobile-only interaction spec');
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto('/');
      const sheet = page.locator('.sheet');
      await expect(sheet).toHaveClass(/sheet-collapsed/);

      const measure = async () =>
        page.evaluate(() => {
          const el = document.querySelector<HTMLElement>('.sheet')!;
          const scroller = document.querySelector<HTMLElement>('.sheet-scroll')!;
          return {
            height: el.getBoundingClientRect().height,
            top: el.getBoundingClientRect().top,
            pageHeight: document.documentElement.scrollHeight,
            viewportHeight: document.documentElement.clientHeight,
            handleVisible: document.querySelector<HTMLElement>('.sheet-handle')!.getBoundingClientRect().height > 0,
            scrollable: getComputedStyle(scroller).overflowY,
            overflow: scroller.scrollHeight - scroller.clientHeight,
          };
        });

      const collapsed = await measure();
      expect(collapsed.height).toBeLessThan(viewport.height * 0.2);
      expect(collapsed.handleVisible).toBe(true);
      expect(collapsed.pageHeight).toBe(collapsed.viewportHeight);

      await page.getByRole('navigation', { name: 'Workspaces' }).getByRole('button', { name: 'Nearby' }).click();
      await expect(sheet).toHaveClass(/sheet-peek/);
      await sheet.evaluate(async (el) => {
        await Promise.all(el.getAnimations().map((animation) => animation.finished.catch(() => {})));
      });
      const peek = await measure();
      expect(peek.height).toBeGreaterThan(collapsed.height);
      expect(peek.overflow).toBeGreaterThan(0);
      expect(peek.scrollable).toBe('auto');
      expect(peek.pageHeight).toBe(peek.viewportHeight);

      await page.locator('.sheet-handle').press('Enter');
      await expect(sheet).toHaveClass(/sheet-expanded/);
      await sheet.evaluate(async (el) => {
        await Promise.all(el.getAnimations().map((animation) => animation.finished.catch(() => {})));
      });
      const expanded = await measure();
      expect(expanded.height).toBeGreaterThan(peek.height);
      expect(expanded.height).toBeLessThan(viewport.height);
      expect(expanded.top).toBeGreaterThan(0);
      expect(expanded.pageHeight).toBe(expanded.viewportHeight);
      expect(expanded.handleVisible).toBe(true);

      await page.locator('.sheet-handle').press('Enter');
      await expect(sheet).toHaveClass(/sheet-collapsed/);
    });
  }
});
