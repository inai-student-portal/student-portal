import { expect, test } from "@playwright/test";

// The Playwright servers use E2E_TEST_MODE and a disposable SQLite database.
// Browser login cookie is scoped to localhost, so use the same host for admin API calls.
const backend = process.env.E2E_BACKEND_ORIGIN || "http://localhost:18000";

test("public search indexes published CMS items but never private content", async ({ page, request }) => {
  await page.goto("/admin/login");
  await page.getByPlaceholder("E-mail").fill("admin.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("admin-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);

  async function create(resource: string, data: Record<string, unknown>) {
    const response = await page.request.post(`${backend}/api/admin/${resource}`, {
      data,
      headers: { Origin: process.env.E2E_FRONTEND_ORIGIN || "http://localhost:13000" },
    });
    expect(response.status(), await response.text()).toBe(201);
    return response.json();
  }

  const article = await create("news", {
    title: "КҮНДӨЛҮК студент жаңылыктары",
    slug: "search-news-test",
    content: "<p>Открытая информация для студентов</p>",
    status: "published",
  });
  const event = await create("events", {
    title: "Күндөлүк конференция",
    slug: "search-events-test",
    content: "Открытая конференция",
    event_date: "2027-03-01",
    status: "published",
  });
  const cmsPage = await create("pages", {
    title: "Полезная страница",
    slug: "search-page-test",
    content_blocks: [{ type: "text", content: "КҮНДӨЛҮК программа" }],
    is_published: true,
  });
  await create("news", {
    title: "КҮНДӨЛҮК закрытый черновик",
    slug: "search-news-private",
    content: "ДРАФТ-СЕКРЕТ",
    status: "draft",
  });
  await create("news", {
    title: "КҮНДӨЛҮК будущий выпуск",
    slug: "search-news-future",
    content: "ЗАПЛАНИРОВАНО-СЕКРЕТ",
    status: "published",
    publish_date: "2099-12-31T00:00:00",
  });
  await create("events", {
    title: "КҮНДӨЛҮК архив",
    slug: "search-event-archived",
    content: "АРХИВ-СЕКРЕТ",
    status: "archived",
  });
  await create("pages", {
    title: "КҮНДӨЛҮК скрытая страница",
    slug: "search-page-draft",
    content: "СТРАНИЦА-СЕКРЕТ",
    is_published: false,
  });

  // No authentication: the public endpoint must return ONLY public records.
  const api = await request.get(`${backend}/api/search?q=${encodeURIComponent("күндөлүк")}`);
  expect(api.status()).toBe(200);
  const hits = await api.json();
  expect(hits).toHaveLength(3);
  expect(new Set(hits.map((h: { kind: string }) => h.kind))).toEqual(
    new Set(["news", "event", "page"]),
  );
  expect(hits.map((h: { title: string }) => h.title).join(" ")).not.toMatch(/черновик|будущий|архив|скрытая/);

  await page.goto("/search?q=" + encodeURIComponent("күндөлүк"));
  await expect(page.getByRole("heading", { name: "КҮНДӨЛҮК студент жаңылыктары" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Күндөлүк конференция" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Полезная страница" })).toBeVisible();
  await expect(page.locator(`a[href="/news/${article.id}"]`)).toBeVisible();
  await expect(page.locator(`a[href="/events/${event.id}"]`)).toBeVisible();
  await expect(page.locator(`a[href="/pages/${cmsPage.slug}"]`)).toBeVisible();
  await expect(page.getByText("КҮНДӨЛҮК закрытый черновик")).toHaveCount(0);
  await expect(page.getByText("КҮНДӨЛҮК будущий выпуск")).toHaveCount(0);

  await page.locator('main input[aria-label="Поиск по сайту"]').fill("ДРАФТ-СЕКРЕТ");
  await page.getByRole("button", { name: "Найти" }).click();
  await expect(page).toHaveURL(/\/search\?q=/);
  await expect(page.getByText("Ничего не найдено")).toBeVisible();

  // Static informational links remain searchable, but not fictitious newsData.
  await page.locator('main input[aria-label="Поиск по сайту"]').fill("Контакты");
  await page.getByRole("button", { name: "Найти" }).click();
  const contactsResult = page.locator('main a[href="/contacts"]').filter({
    has: page.getByRole("heading", { name: "Контакты", exact: true }),
  });
  await expect(contactsResult).toBeVisible();
});
