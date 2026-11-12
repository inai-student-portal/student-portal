import { expect, test } from "@playwright/test";

test("alumni resumes page does not imply private resumes are publicly listed", async ({ page }) => {
  await page.goto("/alumni/resumes");
  await expect(page.getByRole("heading", { name: "Резюме выпускников" })).toBeVisible();
  await expect(page.getByText("Публичный каталог резюме не открыт.", { exact: false })).toBeVisible();
  await expect(page.getByRole("link", { name: "Перейти в личный кабинет" }))
    .toHaveAttribute("href", "/students/profile");
  await expect(page.getByText("Страница в разработке")).toHaveCount(0);
});

test("student profile no longer offers photo upload that is not persisted", async ({ page }) => {
  await page.goto("/login");
  await page.getByPlaceholder("E-mail").fill("student.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("student-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/students\/profile/);
  await expect(page.getByText("E2E Student").first()).toBeVisible();
  await expect(page.locator('input[type="file"]')).toHaveCount(0);
});
