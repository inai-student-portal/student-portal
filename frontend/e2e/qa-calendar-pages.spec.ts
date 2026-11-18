import { expect, test } from "@playwright/test";

// Date-only values must not drift to the previous day in negative UTC zones.
test.use({ timezoneId: "America/Los_Angeles" });

test("calendar-only event dates remain the same day in California", async ({ page }) => {
  await page.route("**/api/admin/events/public/catalog*", async route => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        items: [{
          id: 2027, title: "Date-only QA event", event_date: "2027-04-15",
          excerpt: "Date-only regression", category: "QA", cover_image: null,
          status: "published", event_time: null, location: "Bishkek",
          is_featured: false, created_at: "2027-01-01T00:00:00",
        }],
        total: 1, categories: ["QA"],
      }),
    });
  });
  await page.goto("/events");
  const card = page.getByRole("link", { name: /Date-only QA event/ });
  await expect(card).toBeVisible();
  await expect(card.getByText("15.04.2027")).toBeVisible();
});

test("missing CMS page is 404 rather than an outage", async ({ page }) => {
  await page.goto("/pages/a-qa-page-that-does-not-exist");
  await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
});
