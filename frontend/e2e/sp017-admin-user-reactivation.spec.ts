import { expect, test } from "@playwright/test";

test("admin user deactivation and restoration", async ({ page }) => {
  await page.goto("/admin/login");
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
  page.on("dialog", dialog => void dialog.accept());
  await page.getByPlaceholder("Поиск по имени или email...").fill("reactivate-student.e2e@example.org");
  const row = page.getByRole("row").filter({ hasText: "reactivate-student.e2e@example.org" });
  await expect(row).toContainText("Активен");
  await expect(row).toContainText("AIN-2-24");

  const [deactivated] = await Promise.all([
    page.waitForResponse(response => response.url().includes("/api/admin/users/") &&
      response.request().method() === "DELETE"),
    row.getByRole("button", { name: "Деактивировать Reactivation E2E Student" }).click(),
  ]);
  expect(deactivated.status(), await deactivated.text()).toBe(200);
  await expect(row).toContainText("Неактивен");

  const [restored] = await Promise.all([
    page.waitForResponse(response => response.url().includes("/api/admin/users/") &&
      response.request().method() === "PUT"),
    row.getByRole("button", { name: "Восстановить Reactivation E2E Student" }).click(),
  ]);
  expect(restored.status(), await restored.text()).toBe(200);
  const user = await restored.json();
  expect(user.is_active).toBe(true);
  expect(user.group).toBe("AIN-2-24");
  await expect(row).toContainText("Активен");
  await expect(row).toContainText("AIN-2-24");
});
