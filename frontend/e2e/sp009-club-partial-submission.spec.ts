import { expect, test } from "@playwright/test";

test("failed second club request remains visible and retry does not duplicate first request", async ({ page }) => {
  const submittedIds: number[] = [];
  let failSecondOnce = true;

  await page.route("**/api/clubs", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify([
      { id: 101, name: "E2E Alpha Club", is_active: true },
      { id: 102, name: "E2E Beta Club", is_active: true },
    ]),
  }));
  await page.route("**/api/clubs/my-clubs", route => route.fulfill({
    status: 200, contentType: "application/json", body: "[]",
  }));
  await page.route("**/api/clubs/join", async route => {
    const request = route.request().postDataJSON();
    submittedIds.push(request.club_id);
    if (request.club_id === 102 && failSecondOnce) {
      failSecondOnce = false;
      await route.fulfill({
        status: 500, contentType: "application/json",
        body: JSON.stringify({ detail: "Simulated temporary failure" }),
      });
    } else {
      await route.fulfill({
        status: 200, contentType: "application/json",
        body: JSON.stringify({ id: request.club_id, club_id: request.club_id, status: "pending" }),
      });
    }
  });

  await page.goto("/login");
  await page.getByPlaceholder("E-mail").fill("student.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("student-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/students\/profile/);
  await page.getByRole("button", { name: "Подать заявку на вступление в клуб" }).click();
  await page.getByPlaceholder("@username или +996XXXXXXXXX").fill("@partial_e2e");
  await page.getByPlaceholder("Выберите клуб").click();
  await page.getByRole("option", { name: "E2E Alpha Club" }).click();
  await page.getByRole("option", { name: "E2E Beta Club" }).click();
  await page.getByPlaceholder("Выберите клуб").press("Escape");
  await page.getByRole("button", { name: "Отправить заявку" }).click();

  await expect(page.getByRole("alert").filter({ hasText: "Ошибка для клуба" })).toContainText("Сохранены: E2E Alpha Club");
  await expect(page.getByRole("button", { name: "Отправить заявку" })).toBeVisible();
  expect(submittedIds).toEqual([101, 102]);

  await page.getByRole("button", { name: "Отправить заявку" }).click();
  await expect(page.getByRole("button", { name: "Подать заявку на вступление в клуб" })).toBeVisible();
  expect(submittedIds).toEqual([101, 102, 102]);
});
