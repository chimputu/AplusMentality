import { expect, test } from '@playwright/test';

test('Course catalog has no page overflow and keeps subject tabs tappable at mobile and desktop widths', async ({ page }) => {
  const catalog = page.getByRole('region', { name: 'Explore courses by subject' });

  for (const viewport of [
    { width: 375, height: 812 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(catalog).toBeVisible();

    const csTab = catalog.getByRole('tab', { name: 'Computer Science' });
    await expect(async () => {
      if ((await csTab.getAttribute('aria-selected')) !== 'true') {
        await csTab.click();
      }
      await expect(csTab).toHaveAttribute('aria-selected', 'true', { timeout: 1000 });
    }).toPass({ timeout: 30_000 });

    const layout = await catalog.evaluate((section) => {
      const shortTabs = Array.from(section.querySelectorAll<HTMLElement>('[role="tab"]'))
        .map((element) => {
          const rect = element.getBoundingClientRect();
          return { text: element.textContent?.trim(), width: rect.width, height: rect.height };
        })
        .filter(({ width, height }) => width < 44 || height < 44);

      return {
        viewportWidth: document.documentElement.clientWidth,
        documentWidth: document.documentElement.scrollWidth,
        shortTabs,
      };
    });

    expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewportWidth);
    expect(layout.shortTabs).toEqual([]);
  }
});
