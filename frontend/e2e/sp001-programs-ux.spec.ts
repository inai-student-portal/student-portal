import { expect, test } from "@playwright/test";

const programs = [
  {
    id: 1,
    slug: "software-engineering",
    title: "Программные технологии",
    description: "Проверочная образовательная программа",
    image: null,
  },
];

test.beforeEach(async ({ page }) => {
  await page.route("**/api/admin/programs/public*", async route => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(programs),
    });
  });
});

test("program cards fit a narrow mobile viewport without horizontal scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/applicants/programs");
  await expect(page.getByRole("heading", { name: "Программные технологии" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Контакты института" })).toHaveAttribute("href", "/contacts");
  const metrics = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth,
  }));
  expect(metrics.documentWidth).toBeLessThanOrEqual(metrics.viewportWidth);
});

test("master admissions has an actual destination instead of a nonfunctional video placeholder", async ({ page }) => {
  await page.goto("/applicants/programs");
  await page.getByRole("button", { name: "Магистратура" }).click();
  await expect(page.getByRole("link", { name: "Открыть правила приема" }))
    .toHaveAttribute("href", "/applicants/rules?degree=master");
  await expect(page.getByText("YouTube видео", { exact: true })).toHaveCount(0);
});
