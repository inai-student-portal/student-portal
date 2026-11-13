import { expect, test, type Page } from '@playwright/test';

const picker = (page: Page) => page.locator('select').filter({
  has: page.locator('option[value="ky"]'),
}).filter({ visible: true });

test('language persists from public pages to login, reload and student profile', async ({ page }) => {
  await page.goto('/contacts');
  await picker(page).selectOption('en');
  await expect(page.getByRole('heading', { name: 'Contact', exact: true })).toBeVisible();
  await page.goto('/login');
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveTitle(/Kyrgyz-German Institute/);
  await page.locator('input[name=email]').fill('student.e2e@example.org');
  await page.locator('input[name=password]').fill('student-e2e-2026-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/students\/profile/);
  await expect(page.getByRole('tab', { name: 'Personal details' })).toBeVisible();
  await picker(page).selectOption('ky');
  await expect(page.getByRole('tab', { name: 'Жеке маалыматтар' })).toBeVisible();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ky');
  await expect(page.getByRole('tab', { name: 'Жеке маалыматтар' })).toBeVisible();
});

test('admin form relabels selections without losing the draft or changing an API category', async ({ page }) => {
  await page.goto('/login');
  await page.locator('input[name=email]').fill('admin.e2e@example.org');
  await page.locator('input[name=password]').fill('admin-e2e-2026-password');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);
  await page.goto('/admin/events/create');
  await expect(page.getByRole('heading', { name: 'Добавление мероприятия' })).toBeVisible();
  await page.getByLabel('Название мероприятия').fill('Localization test draft');
  await page.getByLabel('Описание программы').fill('A synthetic event for testing unchanged category values.');
  await page.getByRole('textbox', { name: 'Категория', exact: true }).click();
  await page.getByRole('option', { name: 'Хакатоны', exact: true }).click();
  await picker(page).selectOption('de');
  await expect(page.getByRole('heading', { name: 'Veranstaltung erstellen' })).toBeVisible();
  await expect(page.getByLabel('Veranstaltungstitel')).toHaveValue('Localization test draft');
  await expect(page.getByRole('textbox', { name: 'Kategorie', exact: true })).toHaveValue('Hackathons');
  page.on('dialog', dialog => dialog.accept());
  const request = page.waitForRequest(r => r.url().endsWith('/api/admin/events') && r.method() === 'POST');
  await page.getByRole('button', { name: 'Veranstaltung speichern' }).click();
  expect((await request).postDataJSON().category).toBe('Хакатоны');
  await expect(page).toHaveURL(/\/admin\/events$/);
});

test('localized validation and public search do not require translated CMS records', async ({ page }) => {
  await page.goto('/login');
  await picker(page).selectOption('de');
  await page.route('**/api/auth/login', route => route.fulfill({
    status: 422,
    json: { detail: [{ loc: ['body', 'email'], msg: 'invalid email' }] },
  }));
  await page.locator('input[name=email]').fill('test@example.org');
  await page.locator('input[name=password]').fill('synthetic-password');
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(page.locator('#login-page').getByRole('alert')).toHaveText('Geben Sie eine gültige E-Mail-Adresse ein.');
  await page.goto('/search?q=Kontakt');
  const results = page.locator('main');
  await expect(results.getByRole('heading', { name: 'Kontakt', exact: true })).toBeVisible();
});
