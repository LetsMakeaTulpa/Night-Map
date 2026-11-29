import { expect, test, type Page } from '@playwright/test';
import { isMobileProject, openMap } from './helpers';

async function openBuildings(page: Page, projectName: string) {
  if (isMobileProject(projectName)) {
    await page
      .getByRole('navigation', { name: 'Workspaces' })
      .getByRole('button', { name: 'Buildings', exact: true })
      .click();
    return;
  }
  await page.getByRole('button', { name: 'Buildings', exact: true }).first().click();
}

async function leaveBuildings(page: Page, projectName: string) {
  if (isMobileProject(projectName)) {
    await page
      .getByRole('navigation', { name: 'Workspaces' })
      .getByRole('button', { name: 'Messages', exact: true })
      .click();
    return;
  }
  await page.getByRole('button', { name: 'Close workspace' }).click();
}

test('reported-vacancy filter plots 919 located dossiers and leaves unmapped dossiers searchable', async ({
  page,
}, testInfo) => {
  await openMap(page);
  await openBuildings(page, testInfo.project.name);
  await expect(page.getByRole('heading', { name: 'Vacant & derelict registry' })).toBeVisible();

  // A dossier with no coordinates stays in the table and keeps its search hit.
  const search = page.getByLabel(/Search all .* dossiers/);
  await search.fill('101 Gambier');
  const unmapped = page.locator('.building-row').filter({ hasText: '101 Gambier St' });
  await expect(unmapped).toBeVisible();
  await expect(unmapped).toContainText('no mapped position');

  // Grouping the two reported-vacancy classes narrows the located count from
  // 1,804 (all located dossiers) to 919.
  await page.getByLabel('Record classification').selectOption('vacancy');
  const showOnMap = page.getByRole('button', { name: /Show 919 located dossiers on the map/ });
  await expect(showOnMap).toBeVisible();
  await showOnMap.click();

  const status = page.getByTestId('registry-status');
  await expect(status).toBeVisible();
  await expect(status).toHaveText(
    '919 parcel dossiers with a mapped position · reported vacant / derelict',
  );
  await expect(status).not.toContainText('1,804');

  // Leaving and reopening Buildings must not reset the control to "all" and
  // leave it disagreeing with the layer the map is still plotting.
  await leaveBuildings(page, testInfo.project.name);
  await openBuildings(page, testInfo.project.name);
  await expect(page.getByLabel('Record classification')).toHaveValue('vacancy');
});
