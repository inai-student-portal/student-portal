import { expect, test } from "@playwright/test";

test("published program list does not fall back to unpublished static records after API error", async ({ page }) => {
  await page.route("**/api/admin/programs/public?*", async route => {
    await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ detail: "offline" }) });
  });
  await page.goto("/applicants/programs");
  await expect(page.getByRole("alert").filter({ hasText: "Не удалось загрузить программы" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Повторить загрузку" })).toBeVisible();
  await expect(page.getByText("Программные технологии", { exact: true })).toHaveCount(0);
});

test("unpublished program detail never reappears through a hardcoded fallback on 404", async ({ page }) => {
  await page.route("**/api/admin/programs/public/software-engineering", async route => {
    await route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ detail: "Program not found" }) });
  });
  await page.goto("/applicants/programs/software-engineering");
  await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Программные технологии" })).toHaveCount(0);
});

test("program detail API 503 displays a retryable error rather than an unpublished static page", async ({ page }) => {
  await page.route("**/api/admin/programs/public/software-engineering", async route => {
    await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ detail: "offline" }) });
  });
  await page.goto("/applicants/programs/software-engineering");
  await expect(page.getByRole("alert").filter({ hasText: "Не удалось загрузить программу" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Повторить загрузку" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Программные технологии" })).toHaveCount(0);
});
