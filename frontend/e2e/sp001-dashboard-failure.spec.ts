import { expect, test } from "@playwright/test";

test("admin dashboard reports API failure and recovers instead of showing misleading zero metrics", async ({ page }) => {
  let unavailable = true;
  await page.route("**/api/admin/dashboard/stats", async route => {
    if (unavailable) {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ detail: "Service unavailable" }),
      });
    } else {
      await route.continue();
    }
  });

  await page.goto("/admin/login");
  await page.getByPlaceholder("E-mail").fill("admin.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("admin-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();

  await expect(page).toHaveURL(/\/admin\/dashboard/);
  await expect(page.getByText("Не удалось загрузить статистику. Данные временно недоступны."))
    .toBeVisible();
  await expect(page.getByText("Страниц", { exact: true })).toHaveCount(0);

  unavailable = false;
  await page.getByRole("button", { name: "Повторить загрузку" }).click();
  await expect(page.getByText("Страниц", { exact: true })).toBeVisible();
});
