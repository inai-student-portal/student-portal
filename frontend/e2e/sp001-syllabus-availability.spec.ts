import { expect, test } from "@playwright/test";

test("catalog does not advertise nonexistent PDF syllabuses", async ({ page }) => {
  await page.goto("/applicants/catalog");
  const firstCourse = page.locator('a[href^="/applicants/catalog/"]').first();
  await expect(firstCourse).toBeVisible();
  await firstCourse.click();
  await expect(page.getByText("PDF-силлабус пока не опубликован институтом.")).toBeVisible();
  await expect(page.locator('a[href^="/syllabuses/"]')).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Контакты института" }))
    .toHaveAttribute("href", "/contacts");
});
