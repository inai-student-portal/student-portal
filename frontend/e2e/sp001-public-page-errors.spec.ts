import { expect, test } from "@playwright/test";

test("a public CMS outage is not presented as an unpublished page", async ({ page }) => {
  await page.route("**/api/admin/pages/slug/example-page", async route => {
    await route.fulfill({ status: 503, contentType: "application/json",
      body: JSON.stringify({ detail: "Service unavailable" }) });
  });
  await page.goto("/pages/example-page");
  await expect(page.getByRole("heading", { name: "Страница временно недоступна" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Повторить загрузку" })).toBeVisible();
  await expect(page.getByText("404", { exact: true })).toHaveCount(0);
});

test("a genuinely unpublished CMS page remains unavailable", async ({ page }) => {
  await page.route("**/api/admin/pages/slug/example-page", async route => {
    await route.fulfill({ status: 404, contentType: "application/json",
      body: JSON.stringify({ detail: "Page not found" }) });
  });
  await page.goto("/pages/example-page");
  await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Повторить загрузку" })).toHaveCount(0);
});
