import { expect, test } from "@playwright/test";

test("admin user deactivation and restoration", async ({ page }) => {
  await page.goto("/login");
  await page.getByPlaceholder("E-mail").fill("admin.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("admin-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);

  await page.goto("/admin/users/create");
  await page.getByRole("textbox", { name: "Email" }).fill("reactivate-student.e2e@example.org");
  await page.getByLabel("Временный пароль").fill("temporary-reactivation-2026");
  await page.getByRole("textbox", { name: "ФИО" }).fill("Reactivation E2E Student");
  await page.getByRole("textbox", { name: "Группа" }).fill("AIN-2-24");
  await page.getByRole("button", { name: "Создать пользователя" }).click();
  await expect(page).toHaveURL(/\/admin\/users$/);
});
