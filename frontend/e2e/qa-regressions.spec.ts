import { expect, test, type Page } from "@playwright/test";

// The editor can be abroad; the publication input must still mean Bishkek.
test.use({ timezoneId: "Europe/Berlin" });

async function signInAdmin(page: Page) {
  page.on("dialog", dialog => dialog.accept());
  await page.goto("/admin/login");
  await page.getByPlaceholder("E-mail").fill("admin.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("admin-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);
}

test("editing a publication in Bishkek never shifts its local time", async ({ page }) => {
  await signInAdmin(page);
  await page.goto("/admin/news/create");
  await page.getByLabel("Заголовок новости").fill("Regression publication time");
  await page.getByLabel("Текст новости").fill("Check UTC/local conversion.");
  await expect(page.getByText("Бишкек (UTC+6)")).toBeVisible();
  await page.getByLabel("Дата публикации").fill("2027-03-01T10:45");
  const [createdResponse] = await Promise.all([
    page.waitForResponse(r => r.request().method() === "POST" &&
      new URL(r.url()).pathname === "/api/admin/news" && r.status() === 201),
    page.getByRole("button", { name: "Сохранить новость" }).click(),
  ]);
  const created = await createdResponse.json();
  expect(created.publish_date).toBe("2027-03-01T04:45:00");

  await page.goto(`/admin/news/${created.id}/edit`);
  await expect(page.getByLabel("Дата публикации")).toHaveValue("2027-03-01T10:45");
  const [savedResponse] = await Promise.all([
    page.waitForResponse(r => r.request().method() === "PUT" &&
      new URL(r.url()).pathname === `/api/admin/news/${created.id}` && r.status() === 200),
    page.getByRole("button", { name: "Сохранить изменения" }).click(),
  ]);
  const saved = await savedResponse.json();
  expect(saved.publish_date).toBe(created.publish_date);
});

for (const path of ["/students/schedule", "/students/exams", "/students/projects"]) {
  test(`${path} distinguishes an API failure from an empty document list`, async ({ page }) => {
    let unavailable = true;
    await page.route("**/api/admin/documents/public*", async route => {
      await route.fulfill({
        status: unavailable ? 503 : 200,
        contentType: "application/json",
        body: unavailable ? JSON.stringify({ detail: "Service unavailable" }) : "[]",
      });
    });
    await page.goto(path);
    await expect(page.getByRole("alert").getByText("Не удалось загрузить документы.")).toBeVisible();
    unavailable = false;
    await page.getByRole("button", { name: "Повторить загрузку" }).click();
    await expect(page.getByText("Не удалось загрузить документы.")).toHaveCount(0);
  });
}

test("temporary admin API outage does not pretend the session expired", async ({ page }) => {
  await signInAdmin(page);
  await page.route("**/api/auth/me", async route => {
    await route.fulfill({
      status: 503, contentType: "application/json",
      body: JSON.stringify({ detail: "Temporary outage" }),
    });
  });
  await page.goto("/admin/dashboard");
  await expect(page.getByRole("alert").getByText(
    "Не удалось связаться с сервером. Попробуйте ещё раз."
  )).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/dashboard/);
  await page.unroute("**/api/auth/me");
  await page.getByRole("button", { name: "Повторить" }).click();
  // The page may contain unrelated ARIA live regions. Check that the
  // authentication failure cleared and that the real dashboard recovered.
  await expect(page.getByText(
    "Не удалось связаться с сервером. Попробуйте ещё раз."
  )).toHaveCount(0);
  await expect(page.getByText(
    "Не удалось загрузить статистику. Данные временно недоступны."
  )).toHaveCount(0);
  await expect(page.getByText("Страниц", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/dashboard/);
});
