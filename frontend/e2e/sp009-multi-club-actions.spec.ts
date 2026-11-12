import { expect, test } from "@playwright/test";

test("profile actions identify exact pending and active clubs", async ({ page }) => {
  let cancelledId = 0;
  await page.route("**/api/clubs/my-clubs", async route => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([
      { id: 10, club_id: 9, club_name: "Science Club", status: "pending" },
      { id: 11, club_id: 14, club_name: "Art Club", status: "active" },
    ]) });
  });
  await page.route("**/api/clubs/applications/9", async route => {
    cancelledId = 9;
    await route.fulfill({ status: 204, body: "" });
  });
  await page.goto("/login");
  await page.getByPlaceholder("E-mail").fill("student.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("student-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/students\/profile/);
  await expect(page.getByRole("button", { name: "Отменить заявку в клуб Science Club" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Покинуть клуб Art Club" })).toBeVisible();
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Отменить заявку в клуб Science Club" }).click();
  await expect.poll(() => cancelledId).toBe(9);
});
