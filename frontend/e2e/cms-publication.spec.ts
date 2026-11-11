import { expect, test, type Page } from "@playwright/test";

// These tests use only the E2E_TEST_MODE disposable SQLite database started by
// playwright.config.ts, never institutional/production records.
const backendURL = "http://127.0.0.1:8000";

async function signInAsAdmin(page: Page) {
  page.on("dialog", dialog => dialog.accept());
  await page.goto("/login");
  await page.getByPlaceholder("E-mail").fill("admin.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("admin-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);
}

async function saveAndReadResponse(
  page: Page,
  resource: "news" | "events",
  method: "POST" | "PUT",
  saveButton: string,
) {
  const [response] = await Promise.all([
    page.waitForResponse(r =>
      new URL(r.url()).pathname.startsWith(`/api/admin/${resource}`) &&
      r.request().method() === method &&
      r.status() === (method === "POST" ? 201 : 200)
    ),
    page.getByRole("button", { name: saveButton }).click(),
  ]);
  return response.json();
}

test("news editor persists drafts, publishes and archives without changing permalink", async ({ page, request }) => {
  await signInAsAdmin(page);
  await page.goto("/admin/news/create");
  await page.getByLabel("Заголовок новости").fill("Новости тестирования CMS");
  await page.getByLabel("Текст новости").fill("Проверка настоящего сохранения новости через браузер.");

  const news = await saveAndReadResponse(page, "news", "POST", "Сохранить новость");
  expect(news.slug).toBe("новости-тестирования-cms");
  expect(news.status).toBe("draft");
  const publicURL = `${backendURL}/api/admin/news/public/${news.id}`;
  expect((await request.get(publicURL)).status()).toBe(404);

  await page.goto(`/admin/news/${news.id}/edit`);
  await expect(page.getByLabel("Заголовок новости")).toHaveValue("Новости тестирования CMS");
  await page.getByLabel("Заголовок новости").fill("Новое название опубликованной новости");
  await page.getByRole("textbox", { name: "Статус", exact: true }).click();
  await page.getByRole("option", { name: "Опубликовано" }).click();
  const published = await saveAndReadResponse(page, "news", "PUT", "Сохранить изменения");
  expect(published.status).toBe("published");
  expect(published.slug).toBe(news.slug);
  const visible = await request.get(publicURL);
  expect(visible.status()).toBe(200);
  expect((await visible.json()).title).toBe("Новое название опубликованной новости");

  await page.goto(`/admin/news/${news.id}/edit`);
  await expect(page.getByLabel("Заголовок новости")).toHaveValue("Новое название опубликованной новости");
  await page.getByRole("textbox", { name: "Статус", exact: true }).click();
  await page.getByRole("option", { name: "В архив" }).click();
  const archived = await saveAndReadResponse(page, "news", "PUT", "Сохранить изменения");
  expect(archived.status).toBe("archived");
  expect((await request.get(publicURL)).status()).toBe(404);
});

test("events editor keeps occurrence date separate from publication status", async ({ page, request }) => {
  await signInAsAdmin(page);
  await page.goto("/admin/events/create");
  await page.getByLabel("Название мероприятия").fill("Открытая лекция CMS");
  await page.getByLabel("Описание программы").fill("Тестовое мероприятие с настоящим сохранением.");
  await page.getByLabel("Дата проведения").fill("2027-04-15");

  const event = await saveAndReadResponse(page, "events", "POST", "Сохранить мероприятие");
  expect(event.slug).toBe("открытая-лекция-cms");
  expect(event.status).toBe("draft");
  expect(event.event_date).toBe("2027-04-15");
  const publicURL = `${backendURL}/api/admin/events/public/${event.id}`;
  expect((await request.get(publicURL)).status()).toBe(404);

  await page.goto(`/admin/events/${event.id}/edit`);
  await expect(page.getByLabel("Название мероприятия")).toHaveValue("Открытая лекция CMS");
  await page.getByLabel("Название мероприятия").fill("Открытая лекция CMS — обновлено");
  await page.getByRole("textbox", { name: "Статус записи", exact: true }).click();
  await page.getByRole("option", { name: "Опубликовано" }).click();
  const published = await saveAndReadResponse(page, "events", "PUT", "Сохранить изменения");
  expect(published.status).toBe("published");
  expect(published.slug).toBe(event.slug);
  expect(published.event_date).toBe("2027-04-15");
  const visible = await request.get(publicURL);
  expect(visible.status()).toBe(200);
  expect((await visible.json()).title).toBe("Открытая лекция CMS — обновлено");

  await page.goto(`/admin/events/${event.id}/edit`);
  await expect(page.getByLabel("Название мероприятия")).toHaveValue("Открытая лекция CMS — обновлено");
  await page.getByRole("textbox", { name: "Статус записи", exact: true }).click();
  await page.getByRole("option", { name: "Завершено" }).click();
  const archived = await saveAndReadResponse(page, "events", "PUT", "Сохранить изменения");
  expect(archived.status).toBe("archived");
  expect((await request.get(publicURL)).status()).toBe(404);
});
