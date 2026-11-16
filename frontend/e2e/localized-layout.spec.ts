import { expect, test, type Locator, type Page } from '@playwright/test';

async function useLocale(page: Page, locale: 'de' | 'ky') {
  await page.context().addCookies([{ name: 'inai_locale', value: locale, url: new URL('/', test.info().project.use.baseURL!).href }]);
}

async function expectReadableButton(button: Locator) {
  await expect(button).toBeVisible();
  const label = button.locator('.mantine-Button-label');
  await expect.poll(() => label.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const text = range.getBoundingClientRect();
    const labelBox = el.getBoundingClientRect();
    const buttonBox = el.closest('button, a')!.getBoundingClientRect();
    return Math.max(0, labelBox.left - text.left, text.right - labelBox.right,
      buttonBox.top - text.top, text.bottom - buttonBox.bottom);
  })).toBeLessThanOrEqual(1);
}

for (const row of [
  { locale: 'de', contact: 'Die Kontakte des Instituts', rules: 'Zulassungsregeln', master: 'Master' },
  { locale: 'ky', contact: 'Институттун байланыштары', rules: 'Студенттерди кабыл алуу эрежелери', master: 'Магистратура' },
] as const) {
  for (const width of [320, 402]) {
    test(`programs labels and page fit at ${width}px in ${row.locale}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 820 });
      await useLocale(page, row.locale);
      await page.goto('/applicants/programs');
      await expect(page.locator('html')).toHaveAttribute('lang', row.locale);
      const main = page.getByRole('main');
      const contacts = main.getByRole('link', { name: row.contact, exact: true });
      const rules = main.getByRole('link', { name: row.rules, exact: true });
      const assertLayout = async () => {
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
        await expectReadableButton(contacts);
        await expectReadableButton(rules);
      };
      await assertLayout();
      await main.getByRole('button', { name: row.master, exact: true }).click();
      await expect(rules).toHaveAttribute("href", "/applicants/rules?degree=master");
      await assertLayout();
    });
  }
}

test('German homepage CTA shows the whole label at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await useLocale(page, 'de');
  await page.goto('/');
  await expectReadableButton(page.getByRole('link', { name: 'Studiengänge entdecken', exact: true }));
});

test('header switches once at 1024px and closes an open drawer on resize', async ({ page }) => {
  await page.setViewportSize({ width: 1023, height: 820 });
  await page.goto('/');
  const burger = page.getByRole('button', { name: 'Меню', exact: true });
  const desktop = page.locator('header').getByRole('link', { name: 'Абитуриентам', exact: true });
  const drawer = page.getByRole('dialog', { name: 'Меню', exact: true });
  await expect(desktop).toBeHidden();
  await burger.click();
  await expect(drawer).toBeVisible();
  for (const width of [1024, 1199, 1440]) {
    await page.setViewportSize({ width, height: 820 });
    await expect(burger).toBeHidden();
    await expect(drawer).toBeHidden();
    await expect(desktop).toBeVisible();
  }
  await page.setViewportSize({ width: 1023, height: 820 });
  await expect(burger).toBeVisible();
  await expect(desktop).toBeHidden();
  await expect(drawer).toBeHidden();
});

test('Kyrgyz club action is readable and opens the form at 1024px', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 820 });
  await useLocale(page, 'ky');
  await page.goto('/login');
  await page.locator('input[name=email]').fill('student.e2e@example.org');
  await page.locator('input[name=password]').fill('student-e2e-2026-password');
  await page.getByRole('button', { name: 'Кирүү', exact: true }).click();
  await expect(page).toHaveURL(/\/students\/profile$/);
  const clubAction = page.getByRole('button', { name: 'Клубга кирүү үчүн арыз берүү', exact: true });
  await expectReadableButton(clubAction);
  await clubAction.click();
  await expect(page.getByText('Клубга мүчө болуу үчүн арыз', { exact: true })).toBeVisible();
});
