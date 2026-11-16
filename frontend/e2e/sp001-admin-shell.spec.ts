import { expect, test, type Page } from '@playwright/test';

async function login(page: Page, email: string, password: string) {
  await page.goto('/admin/login');
  await page.getByPlaceholder('E-mail').fill(email);
  await page.getByPlaceholder('Пароль').fill(password);
  await page.getByRole('button', { name: 'Войти' }).click();
}

test('admin header shows verified role and no invented search or notifications', async ({ page }) => {
  await login(page, 'admin.e2e@example.org', 'admin-e2e-2026-password');
  await expect(page).toHaveURL(/\/admin\/dashboard/);
  await expect(page.getByText('Администратор', { exact: true })).toBeVisible();
  await expect(page.getByText('Суперадмин', { exact: true })).toHaveCount(0);
  await expect(page.getByPlaceholder('Поиск...', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Меню аккаунта' }).click();
  await expect(page.getByRole('menuitem', { name: 'Безопасность аккаунта' })).toBeVisible();
});

test('mobile admin navigation opens and closes without obscuring the content', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, 'admin.e2e@example.org', 'admin-e2e-2026-password');
  await expect(page).toHaveURL(/\/admin\/dashboard/);
  await page.getByRole('button', { name: 'Открыть меню' }).click();
  await expect(page.getByRole('button', { name: 'Закрыть меню' })).toBeVisible();
  await page.getByRole('button', { name: 'Программы', exact: true }).click();
  await page.getByRole('link', { name: 'Все программы' }).click();
  await expect(page).toHaveURL(/\/admin\/programs/);
  await expect(page.getByRole('button', { name: 'Закрыть меню' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Образовательные программы' })).toBeVisible();
});

test('staff editors never appear as superadmin in the header', async ({ page }) => {
  await login(page, 'news-editor.e2e@example.org', 'news-editor-e2e-2026-password');
  await expect(page).toHaveURL(/\/admin\/news/);
  await expect(page.getByText('Редактор новостей', { exact: true })).toBeVisible();
  await expect(page.getByText('Суперадмин', { exact: true })).toHaveCount(0);
});
