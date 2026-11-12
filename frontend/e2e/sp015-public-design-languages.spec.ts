import { expect, test } from '@playwright/test';

test('all four public language choices persist after reload', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  // Locale changes the accessible label; use stable semantic DOM selector across languages.
  const picker = page.locator('header select').first();
  await expect(picker).toBeVisible();

  for (const item of [
    { locale: 'en', heading: 'INAI: Building the code of tomorrow' },
    { locale: 'ky', heading: 'INAI: Келечектин кодун түзөбүз' },
    { locale: 'de', heading: 'INAI: Wir gestalten den Code der Zukunft' },
    { locale: 'ru', heading: 'INAI: Создаём код будущего' },
  ]) {
    await picker.selectOption(item.locale);
    await expect(page.getByRole('heading', { name: item.heading })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', item.locale);
    await page.reload();
    await expect(page.getByRole('heading', { name: item.heading })).toBeVisible();
  }
});

for (const width of [320, 375, 390, 768, 1024, 1440]) {
  test(`public home fits viewport ${width}px without horizontal clipping`, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('main section')).toHaveCount(6);
    await expect.poll(async () => page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ), { message: `Home overflow at ${width}px` }).toBeLessThanOrEqual(1);
    if ([320, 390, 768, 1440].includes(width)) {
      await test.info().attach(`home-${width}`, {
        body: await page.screenshot({ fullPage: true, animations: 'disabled' }),
        contentType: 'image/png',
      });
    }
  });
}

test('mobile menu allows language change and navigation with one tap', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Меню' }).click();
  // The header also contains a hidden desktop select on narrow screens.
  // Scope selection to the opened accessible Drawer, not the first matching label.
  const mobileDrawer = page.getByRole('dialog', { name: 'Меню' });
  await expect(mobileDrawer).toBeVisible();
  const mobileLanguage = mobileDrawer.getByRole('combobox', { name: 'Язык' });
  await expect(mobileLanguage).toBeVisible();
  await mobileLanguage.selectOption('en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.getByRole('link', { name: 'Admissions', exact: true }).click();
  await expect(page).toHaveURL(/\/applicants\/programs/);
});

test('desktop category navigation opens a real target on one click', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.getByRole('link', { name: 'Абитуриентам', exact: true }).click();
  await expect(page).toHaveURL(/\/applicants\/programs/);
});
