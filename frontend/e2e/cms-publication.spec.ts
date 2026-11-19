import { expect, test, type Page } from "@playwright/test";

// These tests use only the E2E_TEST_MODE disposable SQLite database started by
// playwright.config.ts, never institutional/production records.
const backendURL = process.env.E2E_BACKEND_ORIGIN || "http://127.0.0.1:18000";

async function signInAsAdmin(page: Page) {
  page.on("dialog", dialog => dialog.accept());
  await page.goto("/admin/login");
  await page.getByPlaceholder("E-mail").fill("admin.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("admin-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);
}

async function saveAndReadResponse(
  page: Page,
  resource: "news" | "events" | "pages",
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
  await page.getByRole("option", { name: "Снято с публикации" }).click();
  const archived = await saveAndReadResponse(page, "events", "PUT", "Сохранить изменения");
  expect(archived.status).toBe("archived");
  expect((await request.get(publicURL)).status()).toBe(404);
});


test("page editor persists blocks and menu settings through publish and archive", async ({ page, request }) => {
  await signInAsAdmin(page);
  await page.goto("/admin/pages/create");
  const title = page.getByLabel("Название страницы");
  const slug = page.getByLabel("Slug (URL)");
  await title.fill("Кыргыз тили билим");
  await expect(slug).toHaveValue("кыргыз-тили-билим");
  await title.fill("Кыргыз тили жана билим");
  await expect(slug).toHaveValue("кыргыз-тили-жана-билим");

  const block = page.getByPlaceholder("Введите текст блока...");
  await block.fill("Основной блок страницы");
  await page.getByRole("button", { name: "Добавить блок" }).click();
  await page.getByPlaceholder("Введите текст блока...").nth(1).fill("Дополнительный блок");
  await page.getByText("Показывать в меню навигации", { exact: true }).click();
  await page.getByRole("textbox", { name: "Расположение в меню" }).click();
  await page.getByRole("option", { name: "Студентам" }).click();
  await page.getByLabel("Порядок в меню").fill("17");

  const created = await saveAndReadResponse(page, "pages", "POST", "Сохранить");
  expect(created.slug).toBe("кыргыз-тили-жана-билим");
  expect(created.content_blocks).toHaveLength(2);
  expect(created.is_published).toBe(false);
  expect(created.show_in_menu).toBe(true);
  expect(created.menu_location).toBe("students");
  expect(created.menu_order).toBe(17);

  const publicURL = `${backendURL}/api/admin/pages/slug/${encodeURIComponent(created.slug)}`;
  const menuURL = `${backendURL}/api/admin/pages/menu/all`;
  const isInMenu = async () => (await (await request.get(menuURL)).json())
    .some((item: { id: number }) => item.id === created.id);
  expect((await request.get(publicURL)).status()).toBe(404);
  expect(await isInMenu()).toBe(false);

  await page.goto(`/admin/pages/${created.id}/edit`);
  await expect(page.getByPlaceholder("Введите текст блока...")).toHaveCount(2);
  await page.getByPlaceholder("Введите текст блока...").nth(1).fill("Обновлённый второй блок");
  await page.getByLabel("Название страницы").fill("Обновлённая страница");
  await expect(page.getByLabel("Slug (URL)")).toHaveValue(created.slug);
  await page.getByText("Опубликовать страницу", { exact: true }).click();
  const published = await saveAndReadResponse(page, "pages", "PUT", "Сохранить изменения");
  expect(published.is_published).toBe(true);
  expect(published.slug).toBe(created.slug);
  expect(published.content_blocks[1].content).toBe("Обновлённый второй блок");
  expect(published.menu_location).toBe("students");
  expect((await request.get(publicURL)).status()).toBe(200);
  expect(await isInMenu()).toBe(true);

  await page.goto("/");
  await page.getByRole("link", { name: "Студентам", exact: true }).hover();
  await expect(page.getByRole("menuitem", { name: "Обновлённая страница" })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("button.mantine-Burger-root").click();
  await expect(page.getByRole("link", { name: /Обновлённая страница/ })).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 720 });

  await page.goto(`/pages/${encodeURIComponent(created.slug)}`);
  await expect(page.getByText("Обновлённый второй блок")).toBeVisible();

  await page.goto(`/admin/pages/${created.id}/edit`);
  await page.getByText("Опубликовать страницу", { exact: true }).click();
  const draft = await saveAndReadResponse(page, "pages", "PUT", "Сохранить изменения");
  expect(draft.is_published).toBe(false);
  expect((await request.get(publicURL)).status()).toBe(404);
  expect(await isInMenu()).toBe(false);

  const [removed] = await Promise.all([
    page.waitForResponse(r =>
      new URL(r.url()).pathname === `/api/admin/pages/${created.id}` &&
      r.request().method() === "DELETE" && r.status() === 200),
    (async () => {
      await page.goto("/admin/pages");
      await page.getByRole("row").filter({ hasText: "Обновлённая страница" })
        .getByRole("button", { name: "Удалить" }).click();
    })(),
  ]);
  expect(removed.status()).toBe(200);
  expect((await request.get(publicURL)).status()).toBe(404);
});
