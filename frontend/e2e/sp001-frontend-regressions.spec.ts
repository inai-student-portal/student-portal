import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";

// Production passes NEXT_PUBLIC_API_URL="" and routes uploads through Caddy.
// Development legitimately uses localhost:8000, but page components must
// never bake that host into image src instead of using getImageUrl().
test("published media URLs are not hardcoded in frontend page components", () => {
  const files = [
    "src/components/home/NewsAndEvents.tsx",
    "src/components/home/EventsSection.tsx",
    "src/app/news/[id]/page.tsx",
    "src/app/events/[id]/page.tsx",
    "src/app/events/page.tsx",
  ];
  for (const file of files) {
    const source = readFileSync(path.resolve(__dirname, "..", file), "utf8");
    expect(source, file).not.toContain("http://localhost:8000");
    expect(source, file).toContain("getImageUrl");
  }
});

test("news and events pagination shows different 10-record pages and resets on filters", async ({ page }) => {
  const fakeEvents = Array.from({ length: 15 }, (_, i) => ({
    id: i + 1,
    title: `Проверочное событие №${i + 1}`,
    excerpt: "Тестовое мероприятие INAI",
    category: i < 10 ? "Лекции" : "Встречи",
    event_date: "2026-11-10T12:00:00",
    cover_image: null,
  }));

  await page.route("**/api/admin/events/public/catalog?*", async route => {
    const params = new URL(route.request().url()).searchParams;
    const category = params.get("category");
    const search = (params.get("search") || "").toLowerCase();
    const matching = fakeEvents.filter(item =>
      (!category || item.category === category) &&
      (!search || (item.title + " " + item.excerpt).toLowerCase().includes(search))
    );
    const skip = Number(params.get("skip") || 0);
    const limit = Number(params.get("limit") || 10);
    await route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({
        items: matching.slice(skip, skip + limit),
        total: matching.length,
        categories: ["Лекции", "Встречи"],
      }),
    });
  });

  await page.goto("/events");
  await expect(page.getByRole("heading", { name: "Проверочное событие №1", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Проверочное событие №11", exact: true })).toHaveCount(0);
  const eventCards = page.locator('a[href^="/events/"]');
  await expect(eventCards).toHaveCount(10);
  await page.getByRole("button", { name: "Страница 2", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Проверочное событие №11", exact: true })).toBeVisible();
  await expect(eventCards).toHaveCount(5);
  await expect(page.getByRole("heading", { name: "Проверочное событие №1", exact: true })).toHaveCount(0);

  // Filtering must return to page 1; the selected category only has five items.
  await page.getByRole("button", { name: "Встречи" }).click();
  await expect(eventCards).toHaveCount(5);
  await page.getByPlaceholder("Поиск", { exact: true }).fill("№14");
  await expect(eventCards).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "Проверочное событие №14", exact: true })).toBeVisible();
});

test("public API errors are displayed as errors, not mistaken for empty publications", async ({ page }) => {
  await page.route("**/api/admin/events/public/catalog?*", async route => {
    await route.fulfill({
      status: 503,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "http://localhost:13000" },
      body: JSON.stringify({ detail: "Temporarily unavailable" }),
    });
  });
  await page.goto("/events");
  await expect(page.getByText("Не удалось загрузить публикации. Проверьте подключение и попробуйте снова.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Повторить загрузку" })).toBeVisible();
  await expect(page.getByText("По вашему запросу ничего не найдено.")).toHaveCount(0);
});

test("frontend no longer exposes dead student resume link or public debug route", async ({ page }) => {
  const headerSource = readFileSync(path.resolve(__dirname, "../src/components/layout/Header.tsx"), "utf8");
  expect(headerSource).not.toContain('href="/students/resumes"');
  await page.goto("/");
  await expect(page.locator("header").getByRole("link", { name: "Войти", exact: true }))
    .toHaveAttribute("href", "/login");
  await page.goto("/debug");
  await expect(page.getByText("Страница не найдена")).toBeVisible();
});

test("program actions go somewhere useful, contacts never link fake social buttons to homepage", async ({ page }) => {
  // A published program is required; the old static fallback is intentionally removed.
  await page.route("**/api/admin/programs/public/software-engineering", async route => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: 1, slug: "software-engineering", title: "Программные технологии",
        description: "Published CMS program",
      }),
    });
  });
  await page.goto("/applicants/programs/software-engineering");
  await expect(page.getByRole("link", { name: "Правила поступления" }))
    .toHaveAttribute("href", "/applicants/rules");
  await expect(page.getByRole("link", { name: "Задать вопрос" }))
    .toHaveAttribute("href", "/contacts");

  await page.goto("/contacts");
  await expect(page.getByRole("link", { name: "Instagram INAI" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "YouTube INAI" }).first()).toBeVisible();
  await expect(page.locator('a[href="/"][target="_blank"]')).toHaveCount(0);
});
