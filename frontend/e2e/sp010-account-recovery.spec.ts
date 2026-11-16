import { expect, test } from "@playwright/test";

test("recovery link leads to honest guidance", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Забыли пароль?" }).click();
  await expect(page).toHaveURL(/account-recovery/);
  await expect(page.getByRole("heading", { name: "Восстановление доступа" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Контакты института" }))
    .toHaveAttribute("href", "/contacts");
});

test("administrator sees operator-verified recovery form on student account", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByPlaceholder("E-mail").fill("admin.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("admin-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/admin\/dashboard/);
  await page.goto("/admin/users");
  const student = page.getByRole("row").filter({ has: page.getByRole("cell", { name: "student.e2e@example.org", exact: true }) });
  await student.getByRole("link", { name: /Редактировать/ }).click();
  await expect(page.getByRole("heading", { name: "Восстановить доступ к аккаунту" })).toBeVisible();
  await expect(page.getByLabel("Ваш текущий пароль администратора")).toBeVisible();
  await expect(page.getByRole("button", { name: "Сбросить пароль пользователя" })).toBeVisible();
});
