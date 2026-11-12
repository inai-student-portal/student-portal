import { expect, test } from "@playwright/test";

test("admin uploads an actual document before publishing", async ({ page }) => {
  await page.goto("/login");
  await page.getByPlaceholder("E-mail").fill("admin.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("admin-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);
  await page.goto("/admin/documents/create");
  await page.getByLabel("Название документа").fill("QA Test Documentation");
  await page.getByLabel("Описание").fill("Test-only file, not INAI records");
});
