import { expect, test } from "@playwright/test";

test("a Cyrillic club created without a URL is reachable independently as a guest", async ({ page, context }) => {
  await page.goto("/admin/login");
  await page.getByPlaceholder("E-mail").fill("admin.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("admin-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);

  await page.goto("/admin/clubs");
  await page.getByRole("button", { name: "Добавить клуб" }).click();
  await page.getByRole("textbox", { name: "Название клуба" }).fill("Клуб Приёмки");
  await page.getByRole("textbox", { name: "Описание" }).fill("Проверка публикации клуба");
  await page.getByText("Показывать клуб на сайте", { exact: true }).click();
  await page.getByRole("button", { name: "Сохранить клуб" }).click();
  await expect(page.getByRole("row").filter({ hasText: "Клуб Приёмки" })).toContainText("клуб-приёмки");

  await context.clearCookies();
  const clubUrl = "/students/clubs/" + encodeURIComponent("клуб-приёмки");
  await page.goto(clubUrl);
  await expect(page.getByRole("heading", { name: "Клуб Приёмки", exact: true })).toBeVisible();
  await page.goto("/students/clubs");
  const link = page.locator('a[href$="' + encodeURIComponent("клуб-приёмки") + '"]');
  await expect(link).toBeVisible();
  await link.click();
  await expect(page.getByRole("heading", { name: "Клуб Приёмки", exact: true })).toBeVisible();
});

test("page HTML can be previewed without publishing the draft", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByPlaceholder("E-mail").fill("admin.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("admin-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);
  await page.goto("/admin/pages/create");
  await page.getByPlaceholder("Введите текст блока...").fill("<h2>Тест заголовка</h2><ul><li>Первый пункт</li></ul>");
  await page.getByRole("textbox", { name: "Формат блока" }).click();
  await page.getByRole("option", { name: "HTML", exact: true }).click();
  await page.getByRole("button", { name: "Предпросмотр", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Тест заголовка" })).toBeVisible();
  await expect(dialog.getByRole("listitem")).toHaveText("Первый пункт");
  await expect(page).toHaveURL(/\/admin\/pages\/create/);
});
