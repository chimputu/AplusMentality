import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const material = {
  id: 'material-e2e',
  title: 'Cell biology notes',
  description: 'Introductory cell biology material.',
  type: 'NOTES',
  visibility: 'PUBLIC',
  year: 2026,
  week: 2,
  externalUrl: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  course: { id: 'course-e2e', code: 'BIO101', title: 'Cell Biology' },
  tags: [{ id: 'tag-e2e', name: 'Biology' }],
  file: null,
  isBookmarked: false,
  downloadCount: 3,
};

test.beforeEach(async ({ page }) => {
  await page.route('**/*', async (route) => {
    const requestUrl = new URL(route.request().url());
    if (requestUrl.origin === 'http://localhost:31847' || requestUrl.origin === 'http://127.0.0.1:31847') {
      await route.continue();
    } else {
      await route.abort();
    }
  });
});

test('materials library has no axe violations in its main content', async ({ page }) => {
  await page.route('**/api/materials**', async (route) => {
    await route.fulfill({ json: { items: [material], page: 1, limit: 12 } });
  });

  const materialsResponse = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/materials');
  await page.goto('/materials', { waitUntil: 'domcontentloaded' });
  expect((await materialsResponse).status()).toBe(200);
  await expect(page.getByRole('link', { name: material.title })).toBeVisible();
  const results = await new AxeBuilder({ page }).include('main').analyze();
  expect(results.violations).toEqual([]);
});

test('report dialog supports keyboard dismissal and returns focus to its trigger', async ({ page }) => {
  await page.route((url) => url.pathname === '/api/materials/material-e2e', async (route) => {
    await route.fulfill({ json: { ...material, status: 'PUBLISHED', progress: null } });
  });
  await page.route((url) => url.pathname === '/api/materials/material-e2e/report', async (route) => {
    await route.fulfill({ status: 201, json: { id: 'report-e2e', status: 'OPEN' } });
  });

  await page.goto('/materials/material-e2e', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Reject All' }).click();
  const trigger = page.getByRole('button', { name: 'Report material' });
  await expect(trigger).toBeVisible();
  await trigger.click();

  const dialog = page.getByRole('dialog', { name: 'Report this material' });
  await expect(dialog).toBeVisible();
  await expect(page.getByLabel('Reason')).toBeFocused();
  const results = await new AxeBuilder({ page }).include('dialog').analyze();
  expect(results.violations).toEqual([]);

  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
});