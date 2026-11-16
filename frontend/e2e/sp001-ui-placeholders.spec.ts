import { expect, test } from "@playwright/test";
import { localePicker } from './fixtures/locale-picker';

test("public language picker offers exactly the four requested languages", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const picker = localePicker(page);
  await expect(picker).toHaveAccessibleName('Язык, Русский');
  await picker.focus();
  await page.keyboard.press('Enter');
  const options = page.getByRole('menu').getByRole('menuitem');
  await expect(options).toHaveText(['Русский', 'English', 'Кыргызча', 'Deutsch']);
  const current = options.filter({ hasText: 'Русский' });
  await expect(current).toHaveAttribute('aria-current', 'true');
  await expect(current).toBeFocused();
  await page.keyboard.press('End');
  await expect(options.filter({ hasText: 'Deutsch' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await expect(picker).toBeFocused();
  await expect(picker).toHaveAccessibleName('Sprache, Deutsch');
  await expect(page.getByRole('heading', { name: 'INAI: Wir gestalten den Code der Zukunft' }))
    .toBeVisible();
});

test("footer includes functional contacts, no deceptive social homepage links", async ({ page }) => {
  await page.goto("/");
  const footer = page.locator("footer");
  await expect(footer.getByRole("link", { name: "+996 500 549 238" }))
    .toHaveAttribute("href", "tel:+996500549238");
  await expect(footer.getByRole("link", { name: "info@inai.kg" }))
    .toHaveAttribute("href", "mailto:info@inai.kg");
  await expect(footer.locator('a[href="/"]')).toHaveCount(0);

  for (const name of ["Instagram INAI", "YouTube INAI"]) {
    const social = footer.getByRole("link", { name });
    await expect(social).toBeVisible();
    await expect(social).toHaveAttribute("target", "_blank");
    await expect(social).toHaveAttribute("rel", /noopener/);
  }
  await expect(footer.locator('a[href*="t.me/"]')).toHaveCount(0);
  await expect(footer.locator('a[href*="facebook.com"]')).toHaveCount(0);
});

test("ratings are clearly labeled an archive, not a current leaderboard", async ({ page }) => {
  await page.goto("/students/rating");
  await expect(page.getByRole("note")).toContainText("Архив рейтингов");
  await expect(page.getByRole("note")).toContainText("не текущий рейтинг студентов");

  const ratingLinks = page.locator('main a[href*="/uploads/filemanager/"]');
  await expect(ratingLinks).toHaveCount(3);
  await expect(ratingLinks.first()).toHaveAttribute(
    "href",
    /https:\/\/inai\.kg\/uploads\/filemanager\//
  );
  await page.getByRole("textbox", { name: "Учебный год" }).click();
  await expect(page.getByRole("option", { name: "2023-2024" })).toBeVisible();
  await expect(page.getByRole("option", { name: "2024-2025" })).toHaveCount(0);
});
