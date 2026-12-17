import { expect, test } from '@playwright/test';

test('Course Journey has no page overflow and keeps controls tappable at mobile and desktop widths', async ({ page }) => {
  const journey = page.getByRole('region', { name: 'Your Course Journey' });

  for (const viewport of [
    { width: 375, height: 812 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(journey).toBeVisible();
    await expect(page.getByText('BIO111')).toBeVisible();

    await page.getByRole('button', { name: 'Medicine & Surgery (MBChB)' }).click();
    await expect(page.getByRole('button', { name: 'Year 6' })).toBeVisible();

    const layout = await journey.evaluate((section) => {
      const shortTargets = Array.from(section.querySelectorAll<HTMLElement>('button, a[href]'))
        .map((element) => {
          const rect = element.getBoundingClientRect();
          return { width: rect.width, height: rect.height };
        })
        .filter(({ width, height }) => width < 44 || height < 44);

      return {
        viewportWidth: document.documentElement.clientWidth,
        documentWidth: document.documentElement.scrollWidth,
        shortTargets,
      };
    });

    expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewportWidth);
    expect(layout.shortTargets).toEqual([]);
  }
});