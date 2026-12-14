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

test('library remains usable without horizontal overflow across target viewports', async ({ page }) => {
  await page.route((url) => url.pathname === '/api/materials', async (route) => {
    await route.fulfill({ json: { items: [material], page: 1, limit: 12 } });
  });

  await page.goto('/materials', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Learning materials' })).toBeVisible();
  await expect(page.getByRole('link', { name: material.title })).toBeVisible();

  for (const width of [320, 360, 480, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  }
});

test('search and clear filters update the library results', async ({ page }) => {
  const requestedQueries: string[] = [];
  await page.route((url) => url.pathname === '/api/materials', async (route) => {
    const url = new URL(route.request().url());
    const query = url.searchParams.get('q') ?? '';
    requestedQueries.push(query);
    const items = material.title.toLowerCase().includes(query.toLowerCase()) ? [material] : [];
    await route.fulfill({ json: { items, page: Number(url.searchParams.get('page') ?? 1), limit: 12 } });
  });

  await page.goto('/materials', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Reject All' }).click();
  const search = page.getByRole('searchbox', { name: 'Search materials' });
  await search.fill('cell');
  await expect.poll(() => requestedQueries.includes('cell')).toBe(true);
  await expect(page.getByRole('link', { name: material.title })).toBeVisible();

  await search.fill('physics');
  await expect(page.getByRole('heading', { name: 'No materials found' })).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByRole('link', { name: material.title })).toBeVisible();
});