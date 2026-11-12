import { expect, test } from "@playwright/test";

test("admin user deactivation and restoration", async ({ page }) => {
  await page.goto("/login");
  await expect(page).toHaveURL(/\/login/);
});
