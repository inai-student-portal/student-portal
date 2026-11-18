import { expect, test, type Page } from "@playwright/test";

async function logIn(page: Page, email: string, password: string, audience: "student" | "staff" = "student") {
  await page.goto(audience === "staff" ? "/admin/login" : "/login");
  await page.getByPlaceholder("E-mail").fill(email);
  await page.getByPlaceholder("Пароль").fill(password);
  await page.getByRole("button", { name: "Войти" }).click();
}

test("student application, admin approval, resume review and revoked logout", async ({ browser }) => {
  const studentContext = await browser.newContext();
  const adminContext = await browser.newContext();
  const student = await studentContext.newPage();
  const admin = await adminContext.newPage();

  try {
    await logIn(student, "student.e2e@example.org", "student-e2e-2026-password");
    await expect(student).toHaveURL(/\/students\/profile/);
    await expect(student.getByText("E2E Student").first()).toBeVisible();

    const cookie = (await studentContext.cookies()).find(c => c.name === "auth_token");
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe("Lax");

    await student.getByRole("button", { name: "Подать заявку на вступление в клуб" }).click();
    await student.getByPlaceholder("@username или +996XXXXXXXXX").fill("@e2e_student");
    await student.getByPlaceholder("Выберите клуб").click();
    await student.getByRole("option", { name: "E2E Science Club" }).click();
    // Mantine MultiSelect remains open for additional choices; close the
    // floating listbox before clicking the submit button behind it.
    await student.getByPlaceholder("Выберите клуб").press("Escape");
    await student.getByRole("button", { name: "Отправить заявку" }).click();
    await expect(student.getByRole("button", { name: "Отменить заявку в клуб" })).toBeVisible();

    await student.reload();
    await expect(student.getByRole("button", { name: "Отменить заявку в клуб" })).toBeVisible();

    await student.getByRole("button", { name: "Добавить резюме" }).click();
    await student.getByRole("textbox", { name: "ФИО" }).fill("E2E Student");
    await student.getByRole("textbox", { name: "Город" }).fill("Bishkek");
    await student.getByRole("textbox", { name: "Название проекта" }).fill("Tested Portal");
    await student.getByRole("button", { name: "Создать резюме" }).click();
    await expect(student.getByText("Резюме: Ожидает проверки")).toBeVisible();

    await student.reload();
    await expect(student.getByText("Резюме: Ожидает проверки")).toBeVisible();

    await logIn(admin, "admin.e2e@example.org", "admin-e2e-2026-password", "staff");
    // The login route redirects /admin -> /admin/dashboard. Wait for the
    // complete navigation rather than interrupting an in-flight redirect.
    await expect(admin).toHaveURL(/\/admin\/dashboard/);
    await expect(admin.getByText("Обзор", { exact: true }).first()).toBeVisible();
    await admin.goto("/admin/applications", { waitUntil: "domcontentloaded" });
    const application = admin.getByRole("row").filter({ hasText: "E2E Science Club" });
    await expect(application).toContainText("E2E Student");
    await application.getByRole("button", { name: "Одобрить" }).click();
    await expect(admin.getByText("Новых заявок пока нет.")).toBeVisible();

    await admin.goto("/admin/resumes");
    await expect(admin.getByText("Tested Portal")).toBeVisible();
    await admin.getByRole("button", { name: "Одобрить" }).click();
    await expect(admin.getByText("Резюме с таким статусом не найдены.")).toBeVisible();

    await student.reload();
    await expect(student.getByRole("button", { name: "Покинуть клуб" })).toBeVisible();
    await expect(student.getByText("Резюме: Одобрено")).toBeVisible();

    await student.getByRole("button", { name: "Выйти из аккаунта" }).click();
    await expect(student).toHaveURL(/\/login/);
    await student.goto("/students/profile");
    await expect(student).toHaveURL(/\/login/);
  } finally {
    await studentContext.close().catch(() => {});
    await adminContext.close().catch(() => {});
  }
});

test("unauthenticated browser cannot access protected pages", async ({ page }) => {
  await page.goto("/admin/applications");
  await expect(page).toHaveURL(/\/admin\/login$/);
  await page.goto("/students/profile");
  await expect(page).toHaveURL(/\/login/);
});
