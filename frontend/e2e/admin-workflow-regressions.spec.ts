import { expect, test } from "@playwright/test";

test("guards a page draft, recovers a failed editor, and restores a page as draft", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/admin/login");
  await page.getByPlaceholder("E-mail").fill("admin.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("admin-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);
  await page.goto("/admin/pages/create");
  const nav = page.getByRole("navigation", { name: "Управление порталом" });
  const menu = nav.getByRole("link", { name: "Страницы", exact: true });
  await page.getByLabel("Название страницы").fill("Тест восстановления редактора");
  await page.getByPlaceholder("Введите текст блока...").fill("Не терять текст");
  page.once("dialog", dialog => dialog.dismiss());
  await menu.click();
  await expect(page).toHaveURL(/\/admin\/pages\/create$/);
  await expect(page.getByPlaceholder("Введите текст блока...")).toHaveValue("Не терять текст");
  await page.getByRole("button", { name: "Предпросмотр", exact: true }).click();
  const preview = page.getByRole("dialog");
  await expect(preview.getByRole("heading", { name: "Тест восстановления редактора" })).toBeVisible();
  await expect(preview.getByText("Не терять текст")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(preview).toHaveCount(0);
  await page.getByLabel("Meta Title").fill("Проверенный метазаголовок");
  await page.getByText("Опубликовать страницу", { exact: true }).click();
  const saved = page.waitForResponse(r => new URL(r.url()).pathname === "/api/admin/pages" && r.request().method() === "POST");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  const response = await saved;
  expect(response.status()).toBe(201);
  const record = await response.json();
  await expect(page).toHaveURL(/\/admin\/pages$/);
  await page.goto("/pages/" + encodeURIComponent(record.slug));
  await expect(page).toHaveTitle("Проверенный метазаголовок");
  const endpoint = "**/api/admin/pages/" + record.id;
  await page.route(endpoint, route => route.fulfill({status:503, json:{ detail:"Test temporary failure" }}));
  await page.goto("/admin/pages/" + record.id + "/edit");
  await expect(page.getByText("Test temporary failure")).toBeVisible();
  await expect(page.getByRole("button", { name: "Сохранить изменения" })).toHaveCount(0);
  await page.unroute(endpoint);
  await page.getByRole("button", {name:"Повторить загрузку"}).click();
  await expect(page.getByLabel("Название страницы")).toHaveValue(record.title);
  await menu.click();
  const row = page.getByRole("row").filter({hasText:record.title});
  page.once("dialog", dialog => dialog.accept());
  await row.getByRole("button", {name:"В архив"}).click();
  await expect(row).toHaveCount(0);
  await page.getByRole("button", {name:"Архив удалённых записей"}).click();
  page.once("dialog", dialog => dialog.accept());
  await row.getByRole("button", {name:"Восстановить"}).click();
  await expect(row).toHaveCount(0);
  await page.getByRole("button", {name:"Показать рабочие записи"}).click();
  await expect(row).toContainText("Черновик");
});

test("news, event and program drafts show their public content layout before saving", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/admin/login");
  await page.getByPlaceholder("E-mail").fill("admin.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("admin-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);

  for (const article of [
    { area: "news", title: "Заголовок новости", content: "Текст новости", section: "Подробности" },
    { area: "events", title: "Название мероприятия", content: "Описание программы", section: "О событии" },
  ]) {
    await page.goto(`/admin/${article.area}/create`);
    await page.getByLabel(article.title).fill("Редакторская проверка");
    await page.getByLabel(article.content).fill("<h2>Заголовок внутри текста</h2>");
    if (article.area === "events") await page.getByLabel("Место проведения").fill("Главный корпус");
    await page.getByRole("button", { name: "Предпросмотр", exact: true }).click();
    const preview = page.getByRole("dialog");
    await expect(preview.getByRole("heading", { name: "Редакторская проверка", exact: true })).toBeVisible();
    await expect(preview.getByRole("heading", { name: article.section, exact: true })).toBeVisible();
    await expect(preview.getByRole("heading", { name: "Заголовок внутри текста", exact: true })).toBeVisible();
    if (article.area === "events") await expect(preview.getByRole("link", {name: "Открыть на карте"})).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/admin/${article.area}/create$`));
    await page.keyboard.press("Escape");
    await expect(preview).toHaveCount(0);
    page.once("dialog", dialog => dialog.accept());
    await page.goto("/admin/dashboard");
  }

  await page.goto("/admin/programs/create");
  await page.getByLabel("Название программы").fill("Тестовая учебная программа");
  await page.getByLabel("Вступительный текст").fill("Вступление до сохранения");
  await page.getByRole("button", { name: "Предпросмотр", exact: true }).click();
  const preview = page.getByRole("dialog");
  await expect(preview.getByRole("heading", { name: "Тестовая учебная программа", exact: true })).toBeVisible();
  await expect(preview.getByText("Вступление до сохранения")).toBeVisible();
  await expect(preview.getByRole("link", { name: "Правила поступления" })).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/programs\/create$/);
});
