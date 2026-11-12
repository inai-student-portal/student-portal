import { expect, test } from "@playwright/test";

const clubs = [
  { id: 11, name: "E2E Culture Club", slug: "culture", description: "Published activities", is_active: true },
  { id: 12, name: "E2E Hidden Club", slug: "pr", description: "Private draft", is_active: false },
  { id: 13, name: "E2E Unlinked Club", slug: null, description: "Legacy record", is_active: true },
];

test("public directory lists only active CMS clubs and never creates broken slug links", async ({ page }) => {
  await page.route("**/api/clubs", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify(clubs),
  }));
  await page.goto("/students/clubs");
  await expect(page.getByRole("heading", { name: "Клубы и объединения INAI" })).toBeVisible();
  await expect(page.getByText("E2E Culture Club")).toBeVisible();
  await expect(page.getByText("E2E Hidden Club")).toHaveCount(0);
  await expect(page.getByText("E2E Unlinked Club")).toBeVisible();
  await expect(page.getByText("Страница клуба пока не опубликована.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Подробнее о клубе" }))
    .toHaveAttribute("href", "/students/clubs/culture");
});

test("senate direction links require a matching active CMS club", async ({ page }) => {
  await page.route("**/api/clubs", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify(clubs),
  }));
  await page.goto("/students/senate");
  await expect(page.getByRole("link", { name: "Узнать больше", exact: true }))
    .toHaveAttribute("href", "/students/clubs/culture");
  await expect(page.getByRole("link", { name: "Регистрация", exact: true })).toHaveCount(0);
  await expect(page.locator('a[href="/students/clubs/pr"]')).toHaveCount(0);
  await expect(page.getByText("Страница клуба пока недоступна.")).toHaveCount(4);
});

test("club directory gives retryable error instead of invented records", async ({ page }) => {
  await page.route("**/api/clubs", route => route.fulfill({
    status: 503, contentType: "application/json",
    body: JSON.stringify({ detail: "Service temporarily unavailable" }),
  }));
  await page.goto("/students/clubs");
  await expect(page.getByRole("alert").filter({ hasText: "Не удалось загрузить опубликованные клубы" })).toBeVisible();
  await expect(page.getByText("E2E Culture Club")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Повторить загрузку" })).toBeVisible();
});
