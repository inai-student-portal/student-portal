import { expect, test } from '@playwright/test';
import { chooseLocale, localePicker } from './fixtures/locale-picker';

test('all four public language choices persist after reload', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const picker = localePicker(page);
  await expect(picker).toBeVisible();

  for (const item of [
    { locale: 'en', heading: 'INAI: Building the code of tomorrow' },
    { locale: 'ky', heading: 'INAI: Келечектин кодун түзөбүз' },
    { locale: 'de', heading: 'INAI: Wir gestalten den Code der Zukunft' },
    { locale: 'ru', heading: 'INAI: Создаём код будущего' },
  ] as const) {
    await chooseLocale(page, item.locale);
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
  const mobileDrawer = page.getByRole('dialog');
  await expect(mobileDrawer).toBeVisible();
  await chooseLocale(page, 'en', mobileDrawer);
  await mobileDrawer.getByRole('link', { name: 'Admissions', exact: true }).click();
  await expect(page).toHaveURL(/\/applicants\/programs/);
});

test('mobile language menu closes with Escape without closing the drawer', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Меню', exact: true }).click();
  const drawer = page.getByRole('dialog');
  const picker = localePicker(drawer);
  await picker.focus();
  await page.keyboard.press('Enter');
  await expect(drawer.getByRole('menuitem', { name: 'Русский' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(picker).toHaveAttribute('aria-expanded', 'false');
  await expect(picker).toBeFocused();
  await expect(drawer).toBeVisible();
});

test('desktop category navigation opens a real target on one click', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.getByRole('link', { name: 'Абитуриентам', exact: true }).click();
  await expect(page).toHaveURL(/\/applicants\/programs/);
});
