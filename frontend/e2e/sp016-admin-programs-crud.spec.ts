import { test, expect } from "@playwright/test";

test("admin program form is reachable when authenticated", async ({ page }) => {
  await page.goto("/admin/programs/create");
  await expect(page.getByRole("heading", { name: "Добавить программу" })).toBeVisible();
});
