import { expect, test } from "@playwright/test";

test("home page offers only CMS-published active programs", async ({ page }) => {
  await page.route("**/api/admin/programs/public", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify([
      { id: 1, slug: "published-bachelor", title: "Опубликованная программа",
        is_active: true, is_published: true, image: null },
      { id: 2, slug: "draft-program", title: "Скрытая программа",
        is_active: true, is_published: false, image: null },
      { id: 3, slug: "archived-program", title: "Архивная программа",
        is_active: false, is_published: true, image: null },
    ]),
  }));
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Опубликованная программа" }))
    .toHaveAttribute("href", "/applicants/programs/published-bachelor");
  await expect(page.getByRole("link", { name: "Скрытая программа" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Архивная программа" })).toHaveCount(0);
  await expect(page.locator('a[href="/applicants/programs/software-engineering"]')).toHaveCount(0);
});

test("home page does not resurrect static programs after public CMS failure", async ({ page }) => {
  await page.route("**/api/admin/programs/public", route => route.fulfill({
    status: 503, contentType: "application/json",
    body: JSON.stringify({ detail: "service unavailable" }),
  }));
  await page.goto("/");
  await expect(page.getByRole("alert").filter({ hasText: "Не удалось загрузить опубликованные программы" }))
    .toBeVisible();
  await expect(page.locator('a[href="/applicants/programs/software-engineering"]')).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Узнать больше о программах" }))
    .toHaveAttribute("href", "/applicants/programs");
});
