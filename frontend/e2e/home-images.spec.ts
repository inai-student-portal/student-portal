import { expect, test } from '@playwright/test';

for (const [profile, viewport, maxBytes] of [
  ['mobile', { viewport: { width: 390, height: 664 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, 140_000],
  ['desktop', { viewport: { width: 1440, height: 900 } }, 210_000],
] as const) {
  test.describe(profile, () => {
    test.use(viewport);

    test('home requests exactly one responsive hero and decodes it within budget', async ({ page }) => {
      const heroRequests: string[] = [];
      page.on('request', request => {
        const path = new URL(request.url()).pathname;
        if (/^\/images\/hero-(?:bg\.svg|(?:mobile|desktop)\.webp)$/.test(path)) {
          heroRequests.push(path);
        }
      });

      // A hero variant used as a card cover would legitimately be a second
      // request on desktop. Use a separate cover, as the demo CMS does.
      const programCover = '/images/uni.png';
      await page.route('**/api/admin/programs/public', route => route.fulfill({ json: [{
        id: 1, slug: 'hero-check-program', title: 'Hero check program',
        is_active: true, is_published: true, image: programCover,
      }] }));

      const assetPath = `/images/hero-${profile}.webp`;
      const assetResponse = page.waitForResponse(response => new URL(response.url()).pathname === assetPath);
      await page.goto('/');
      const hero = page.locator('main section').first().locator('picture img');
      await expect(hero).toHaveAttribute('fetchpriority', 'high');
      await hero.evaluate((image: HTMLImageElement) => image.decode());

      const response = await assetResponse;
      expect(response.ok()).toBe(true);
      expect(response.headers()['content-type']).toMatch(/^image\/webp/);
      expect((await response.body()).byteLength).toBeLessThan(maxBytes);
      expect(await hero.evaluate((image: HTMLImageElement) => new URL(image.currentSrc).pathname)).toBe(assetPath);

      const cover = page.getByRole('link', { name: 'Hero check program', exact: true }).locator('img');
      await cover.scrollIntoViewIfNeeded();
      expect(await cover.evaluate(async (image: HTMLImageElement) => {
        await image.decode();
        return new URL(image.currentSrc).pathname;
      })).toBe(programCover);
      expect(heroRequests).toEqual([assetPath]);
    });
  });
}
