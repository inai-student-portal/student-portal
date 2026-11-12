import { expect, test } from "@playwright/test";

test("recovered account is sent to mandatory password change instead of private profile", async ({ page }) => {
  await page.route("**/api/auth/me", async route => {
    await route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({
        id: 1, email: "student.e2e@example.org", full_name: "E2E Student",
        role: "student", is_active: true, must_change_password: true,
      }),
    });
  });

  await page.goto("/login");
  await page.getByPlaceholder("E-mail").fill("student.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("student-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();

  await expect(page).toHaveURL(/\/change-password/);
  await expect(page.getByRole("heading", { name: "Смена временного пароля" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Изменить пароль" })).toBeVisible();
  await expect(page.getByText("До этого остальные функции портала", { exact: false })).toBeVisible();
});
