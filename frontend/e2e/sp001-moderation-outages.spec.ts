import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page) {
  await page.goto("/admin/login");
  await page.getByPlaceholder("E-mail").fill("admin.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("admin-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);
}

test("resume moderation never treats an unavailable queue as empty", async ({ page }) => {
  let unavailable = true;
  await page.route("**/api/admin/resumes?*", async route => {
    if (unavailable) {
      await route.fulfill({ status: 503, contentType: "application/json",
        body: JSON.stringify({ detail: "Unavailable" }) });
    } else {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([{
        id: 77, user_id: 2, full_name: "Example Student", city: "Bishkek",
        linkedin: null, github: null, education: [], projects: [], experience: [],
        skills: {}, consent_to_publish: false, status: "pending",
        review_note: null, created_at: "2026-11-01", updated_at: "2026-11-01",
      }]) });
    }
  });
  await signIn(page);
  await page.goto("/admin/resumes");
  await expect(page.getByText("Не удалось проверить актуальное состояние резюме.")).toBeVisible();
  await expect(page.getByText("Резюме с таким статусом не найдены.")).toHaveCount(0);
  unavailable = false;
  await page.getByRole("button", { name: "Обновить" }).click();
  await expect(page.getByRole("heading", { name: "Example Student" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Одобрить" })).toBeEnabled();
});

test("club moderation does not display a false zero count during outages", async ({ page }) => {
  await page.route("**/api/clubs/admin/applications**", async route => {
    await route.fulfill({ status: 503, contentType: "application/json",
      body: JSON.stringify({ detail: "Unavailable" }) });
  });
  await signIn(page);
  await page.goto("/admin/applications");
  await expect(page.getByText("Актуальный список заявок недоступен. Повторите загрузку.")).toBeVisible();
  await expect(page.getByText("Новых заявок пока нет.")).toHaveCount(0);
  await expect(page.getByText("Ожидают решения: —")).toBeVisible();
});
