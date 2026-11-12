import { expect, test } from "@playwright/test";

test("admin creates club, edits metadata, publishes, then archives public card", async ({ page }) => {
  await page.goto("/login");
  await page.getByPlaceholder("E-mail").fill("admin.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("admin-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);

  await page.goto("/admin/clubs");
  await expect(page.getByRole("heading", { name: "Студенческие клубы" })).toBeVisible();
  await page.getByRole("button", { name: "Добавить клуб" }).click();
  await page.getByRole("textbox", { name: "Название клуба" }).fill("E2E UI Club");
  await page.getByRole("textbox", { name: "Описание" }).fill("Real API-managed club description");
  await page.getByRole("textbox", { name: "Направления деятельности" }).fill("Research\nPractice");
  await page.getByRole("textbox", { name: "Имя руководителя" }).fill("E2E Coordinator");
  // A new record must not become public before an administrator publishes it.
  await expect(page.getByLabel("Показывать клуб на сайте")).not.toBeChecked();
  await page.getByRole("button", { name: "Сохранить клуб" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Клуб сохранён" })).toBeVisible();
  const row = page.getByRole("row").filter({ hasText: "E2E UI Club" });
  await expect(row).toContainText("e2e-ui-club");
  await expect(row).toContainText("Скрыт");

  await row.getByRole("button", { name: "Редактировать E2E UI Club" }).click();
  await expect(page.getByRole("textbox", { name: "Описание" }))
    .toHaveValue("Real API-managed club description");
  await page.getByRole("textbox", { name: "Описание" }).fill("Updated public club description");
  // Mantine renders its native checkbox visually hidden; click the visible label.
  await page.getByText("Показывать клуб на сайте", { exact: true }).click();
  await expect(page.getByLabel("Показывать клуб на сайте")).toBeChecked();
  await page.getByRole("button", { name: "Сохранить клуб" }).click();
  await expect(page.getByRole("row").filter({ hasText: "E2E UI Club" })).toContainText("На сайте");

  await page.goto("/students/clubs/e2e-ui-club");
  await expect(page.getByRole("heading", { name: "E2E UI Club" })).toBeVisible();
  await expect(page.getByText("Updated public club description")).toBeVisible();
  await expect(page.getByText("E2E Coordinator")).toBeVisible();

  await page.goto("/admin/clubs");
  await expect(page.getByRole("row").filter({ hasText: "E2E UI Club" })).toContainText("На сайте");
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "В архив E2E UI Club" }).click();
  await expect(page.getByRole("row").filter({ hasText: "E2E UI Club" })).toContainText("Скрыт");
  await page.goto("/students/clubs/e2e-ui-club");
  await expect(page.getByRole("alert").filter({ hasText: "Не удалось загрузить сведения о клубе" }))
    .toBeVisible();
});
