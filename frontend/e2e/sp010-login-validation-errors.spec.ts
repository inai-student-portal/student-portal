import { expect, test } from '@playwright/test';

test('invalid email yields readable validation instead of [object Object]', async ({ page }) => {
  await page.goto('/login');
  await page.getByPlaceholder('E-mail').fill('admin-demo@example.test');
  await page.getByPlaceholder('Пароль').fill('an-example-password-2026');
  await page.route('**/api/auth/login', async route => {
    await route.fulfill({
      status: 422,
      contentType: 'application/json',
      body: JSON.stringify({
        detail: [{
          type: 'value_error',
          loc: ['body', 'email'],
          msg: 'value is not a valid email address',
          input: 'admin-demo@example.test',
        }],
      }),
    });
  });
  await page.getByRole('button', { name: 'Войти' }).click();
  await expect(page.getByText('Некорректный адрес электронной почты. Проверьте email.')).toBeVisible();
  await expect(page.getByText('[object Object]')).toHaveCount(0);
});
