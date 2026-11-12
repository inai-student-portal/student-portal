import { expect, test } from "@playwright/test";

const club = {
  id: 9, slug: "science", name: "Science club", is_active: true,
  activities: ["Student projects"], benefits: ["Learn together"],
  quote: "Join us", image_url: null, leader_image: null,
  leader_name: "Science Lead", leader_role: "Coordinator", leader_email: null,
};

test("club detail submits its validated contact to API without pretending to save other fields", async ({ page }) => {
  let submitted: Record<string, unknown> | null = null;
  await page.route("**/api/clubs/slug/science", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify(club),
  }));
  await page.route("**/api/clubs/my-clubs", route => route.fulfill({
    status: 200, contentType: "application/json", body: "[]",
  }));
  await page.route("**/api/clubs/join", async route => {
    submitted = route.request().postDataJSON();
    await route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({ id: 1, club_id: 9, club_name: "Science club", status: "pending" }),
    });
  });

  await page.goto("/students/clubs/science");
  await expect(page.getByRole("heading", { name: "Science club" })).toBeVisible();
  await expect(page.getByText("Фото клуба пока не добавлено")).toBeVisible();
  await page.getByRole("textbox", { name: "Контакт в Telegram или WhatsApp" }).fill("@science_member");
  await page.getByRole("button", { name: "Отправить заявку" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Заявка сохранена" })).toBeVisible();
  expect(submitted).toEqual({ club_id: 9, contact: "@science_member" });
  await expect(page.getByText("в течение 24 часов")).toHaveCount(0);
});

test("pending club request is cancellable and is not mislabeled active membership", async ({ page }) => {
  let pending = true;
  let cancelled = false;
  await page.route("**/api/clubs/slug/science", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify(club),
  }));
  await page.route("**/api/clubs/my-clubs", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify(pending ? [{
      id: 17, club_id: 9, club_name: "Science club", status: "pending",
      joined_at: "2026-11-12T12:00:00Z",
    }] : []),
  }));
  await page.route("**/api/clubs/applications/9", async route => {
    cancelled = route.request().method() === "DELETE";
    pending = false;
    await route.fulfill({ status: 204, body: "" });
  });

  await page.goto("/students/clubs/science");
  await expect(page.getByText("Заявка на рассмотрении")).toBeVisible();
  await expect(page.getByRole("button", { name: "Покинуть клуб" })).toHaveCount(0);
  await page.getByRole("button", { name: "Отменить заявку" }).click();
  await expect(page.getByRole("button", { name: "Отправить заявку" })).toBeVisible();
  expect(cancelled).toBe(true);
});
