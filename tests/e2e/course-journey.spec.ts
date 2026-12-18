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

    // SSR renders the section before React hydrates in dev mode. Retry the
    // click until the programme actually selects (aria-pressed flips), so the
    // assertion below is not racing a pre-hydration click that gets dropped.
    const medicine = page.getByRole('button', { name: 'Medicine & Surgery' });
    await expect(async () => {
      if ((await medicine.getAttribute('aria-pressed')) !== 'true') {
        await medicine.click();
      }
      await expect(medicine).toHaveAttribute('aria-pressed', 'true', { timeout: 1000 });
    }).toPass({ timeout: 30_000 });

    const yearSelect = journey.getByRole('combobox', { name: 'Year' });
    await expect(yearSelect).toBeVisible();
    await expect(yearSelect.locator('option')).toHaveCount(6);

    const layout = await journey.evaluate((section) => {
      const shortTargets = Array.from(section.querySelectorAll<HTMLElement>('button, select, a[href]'))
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
