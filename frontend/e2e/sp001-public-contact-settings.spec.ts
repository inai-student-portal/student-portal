import { expect, test } from "@playwright/test";

test("public contacts use published settings without admin authentication", async ({ page }) => {
  const forbiddenRequests: string[] = [];
  await page.route("**/api/admin/settings/public", async route => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        contacts: {
          contact_email: "updated@example.org",
          contact_phone: "+996 312 123456",
          contact_address: "Approved test address",
          contact_hours: "10:00–16:00",
        },
      }),
    });
  });
  await page.route(/\/api\/admin\/settings(?:\?.*)?$/, async route => {
    forbiddenRequests.push(route.request().url());
    await route.fulfill({ status: 403, contentType: "application/json", body: '{"detail":"Forbidden"}' });
  });
  await page.goto("/contacts");
  await expect(page.getByText("updated@example.org").first()).toBeVisible();
  await expect(page.getByText("Approved test address").first()).toBeVisible();
  await expect(page.getByText("10:00–16:00")).toBeVisible();
  expect(forbiddenRequests).toHaveLength(0);
});
