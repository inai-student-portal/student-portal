import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page) {
  await page.goto("/admin/login");
  await page.getByPlaceholder("E-mail").fill("admin.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("admin-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);
}

test("news admin searches the full table and loads records after the first batch", async ({ page }) => {
  const items = Array.from({ length: 55 }, (_, i) => ({
    id: i + 1, title: i === 54 ? "Unique editorial story" : "Editorial news " + i,
    category: "События", status: i % 2 ? "draft" : "published",
    publish_date: null, views: 0, created_at: "2026-11-12T00:00:00",
  }));
  const queries: string[] = [];
  await page.route("**/api/admin/news?*", async route => {
    const params = new URL(route.request().url()).searchParams;
    queries.push(route.request().url());
    const search = (params.get("search") || "").toLowerCase();
    const status = params.get("status");
    const filtered = items.filter(row =>
      (!status || row.status === status) && (!search || row.title.toLowerCase().includes(search)));
    const skip = Number(params.get("skip") || 0);
    const limit = Number(params.get("limit") || 100);
    await route.fulfill({ status: 200, contentType: "application/json",
      body: JSON.stringify(filtered.slice(skip, skip + limit)) });
  });

  await signIn(page);
  await page.goto("/admin/news");
  await expect(page.getByRole("button", { name: "Загрузить ещё" })).toBeVisible();
  await page.getByRole("button", { name: "Загрузить ещё" }).click();
  await expect(page.getByText("Unique editorial story")).toBeVisible();
  expect(queries.some(value => new URL(value).searchParams.get("skip") === "50")).toBe(true);

  await page.getByPlaceholder("Поиск по заголовку новости...").fill("Unique");
  await expect(page.getByText("Unique editorial story")).toBeVisible();
  await expect.poll(() => queries.some(value => new URL(value).searchParams.get("search") === "Unique")).toBe(true);
  await page.getByRole("button", { name: "Черновики" }).click();
  await expect(page.getByText("Новости, удовлетворяющие фильтрам, не найдены.")).toBeVisible();
});

test("CMS pages admin applies search on server, not just first 50 pages", async ({ page }) => {
  const requests: string[] = [];
  const data = Array.from({ length: 52 }, (_, i) => ({
    id: i + 1, title: i === 51 ? "Very unique CMS page" : "Page " + i,
    slug: "page-" + i, is_published: false, template_type: "default",
  }));
  await page.route("**/api/admin/pages?*", async route => {
    const params = new URL(route.request().url()).searchParams;
    requests.push(route.request().url());
    const search = (params.get("search") || "").toLowerCase();
    const matches = data.filter(item => !search || item.title.toLowerCase().includes(search));
    const skip = Number(params.get("skip") || 0);
    const limit = Number(params.get("limit") || 100);
    await route.fulfill({ status: 200, contentType: "application/json",
      body: JSON.stringify(matches.slice(skip, skip + limit)) });
  });
  await signIn(page);
  await page.goto("/admin/pages");
  await expect(page.getByRole("button", { name: "Загрузить ещё" })).toBeVisible();
  await page.getByPlaceholder("Поиск по названию страницы...").fill("Very unique");
  await expect(page.getByText("Very unique CMS page")).toBeVisible();
  await expect.poll(() => requests.some(value => new URL(value).searchParams.get("search") === "Very unique")).toBe(true);
  await expect(page.getByRole("button", { name: "Загрузить ещё" })).toHaveCount(0);
});

test("CMS admin does not treat a 503 as an empty record list and can retry", async ({ page }) => {
  let unavailable = true;
  await page.route("**/api/admin/news?*", async route => {
    await route.fulfill({
      status: unavailable ? 503 : 200,
      contentType: "application/json",
      body: unavailable ? JSON.stringify({ detail: "Unavailable" }) : JSON.stringify([{
        id: 17, title: "Restored CMS item", category: "События",
        status: "draft", publish_date: null, views: 0,
      }]),
    });
  });
  await signIn(page);
  await page.goto("/admin/news");
  await expect(page.locator('td[role="alert"]')).toContainText("Ошибка загрузки");
  await expect(page.getByText("Новости, удовлетворяющие фильтрам, не найдены.")).toHaveCount(0);
  unavailable = false;
  await page.getByRole("button", { name: "Повторить" }).click();
  await expect(page.getByText("Restored CMS item")).toBeVisible();
  await expect(page.locator('td[role="alert"]')).toHaveCount(0);
});
