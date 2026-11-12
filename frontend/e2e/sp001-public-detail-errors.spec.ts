import { expect, test } from "@playwright/test";

for (const kind of ["news", "events"] as const) {
  test(kind + " detail stays readable if the related list API fails", async ({ page }) => {
    const label = kind === "news" ? "Example Published News" : "Example Published Event";
    const record = {
      id: 991, title: label, content: "<p>Verified published content</p>",
      excerpt: "Verified published content", status: "published", is_active: true,
      publish_date: "2026-11-10T10:00:00", event_date: "2026-11-10",
    };
    await page.route("**/api/admin/" + kind + "/public/991", async route => {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(record) });
    });
    await page.route("**/api/admin/" + kind + "/public/list*", async route => {
      await route.fulfill({ status: 503, contentType: "application/json",
        body: JSON.stringify({ detail: "Service unavailable" }) });
    });
    await page.goto("/" + (kind === "news" ? "news" : "events") + "/991");
    await expect(page.getByRole("heading", { name: label })).toBeVisible();
    await expect(page.getByText("Verified published content")).toBeVisible();
    await expect(page.locator('p[role="alert"]')).toHaveCount(0);
  });

  test(kind + " detail reports API failures instead of fake 404s", async ({ page }) => {
    await page.route("**/api/admin/" + kind + "/public/991", async route => {
      await route.fulfill({ status: 503, contentType: "application/json",
        body: JSON.stringify({ detail: "Service unavailable" }) });
    });
    await page.goto("/" + (kind === "news" ? "news" : "events") + "/991");
    await expect(page.locator('p[role="alert"]')).toContainText("Не удалось загрузить");
    await expect(page.getByRole("button", { name: "Повторить загрузку" })).toBeVisible();
    await expect(page.getByText("404", { exact: true })).toHaveCount(0);
  });
}
