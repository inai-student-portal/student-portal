import { expect, test } from "@playwright/test";

test("students can preview their own approved résumé without publishing it", async ({ page }) => {
  await page.goto("/login");
  await page.getByPlaceholder("E-mail").fill("student.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("student-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/students\/profile/);

  await page.route("**/api/students/resume", async route => {
    if (route.request().method() !== "GET") {
      return route.continue();
    }
    await route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({
        id: 207, user_id: 101,
        full_name: "Демо Студент", city: "Бишкек",
        linkedin: null, github: "https://github.com/example",
        education: [{ institution: "INAI", degree: "Бакалавриат" }],
        projects: [{ title: "Student Portal", technologies: "Next.js, FastAPI" }],
        experience: [], skills: { programming: "Python, TypeScript" },
        consent_to_publish: false,
        status: "approved", review_note: null,
        created_at: "2026-11-17T12:00:00",
        updated_at: "2026-11-18T08:00:00",
      }),
    });
  });

  await page.reload();
  await expect(page.getByRole("button", { name: "Просмотреть резюме" })).toBeVisible();
  await page.getByRole("button", { name: "Просмотреть резюме" }).click();
  await expect(page.getByRole("heading", { name: "Предпросмотр резюме" })).toBeVisible();
  await expect(page.getByText("Демо Студент", { exact: true })).toBeVisible();
  await expect(page.getByText("Student Portal", { exact: false })).toBeVisible();
  await expect(page.getByText("Это приватный предпросмотр.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Вернуться в профиль" }).click();
  await expect(page.getByRole("button", { name: "Просмотреть резюме" })).toBeVisible();
});
