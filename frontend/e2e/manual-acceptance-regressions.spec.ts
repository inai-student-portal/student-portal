import { expect, test, type Page } from "@playwright/test";

async function logIn(page: Page, email: string, password: string, audience: "student" | "staff" = "student") {
  await page.goto(audience === "staff" ? "/admin/login" : "/login");
  await page.getByPlaceholder("E-mail").fill(email);
  await page.getByPlaceholder("Пароль").fill(password);
  await page.getByRole("button", { name: "Войти", exact: true }).click();
}

async function createStudent(admin: Page, email: string, temporaryPassword: string, fullName: string) {
  await logIn(admin, "admin.e2e@example.org", "admin-e2e-2026-password", "staff");
  await expect(admin).toHaveURL(/\/admin\/dashboard$/);
  await admin.goto("/admin/users/create");
  await admin.getByRole("textbox", { name: "Email" }).fill(email);
  await admin.getByLabel("Временный пароль").fill(temporaryPassword);
  await admin.getByRole("textbox", { name: "ФИО" }).fill(fullName);
  await admin.getByRole("button", { name: "Создать пользователя" }).click();
  await expect(admin).toHaveURL(/\/admin\/users$/);
}

async function changePassword(student: Page, current: string, replacement: string) {
  await expect(student).toHaveURL(/\/change-password$/);
  await student.getByLabel("Введите текущий пароль", { exact: true }).fill(current);
  await student.getByLabel("Введите новый пароль", { exact: true }).fill(replacement);
  await student.getByLabel("Подтвердите пароль", { exact: true }).fill(replacement);
  await student.getByRole("button", { name: "Изменить пароль", exact: true }).click();
  await expect(student).toHaveURL(/\/login$/);
}

test("operator recovery revokes the old session and requires the student to replace the temporary password", async ({ browser }) => {
  const adminContext = await browser.newContext();
  const studentContext = await browser.newContext();
  const admin = await adminContext.newPage();
  const student = await studentContext.newPage();
  const email = "recovery-flow.e2e@example.org";
  const operatorPassword = "admin-e2e-2026-password";
  const initialPassword = "initial-temporary-2026";
  const originalPassword = "original-student-2026";
  const resetPassword = "reset-temporary-2026";
  const finalPassword = "replacement-student-2026";

  try {
    await createStudent(admin, email, initialPassword, "Recovery Flow Student");

    await logIn(student, email, initialPassword);
    await changePassword(student, initialPassword, originalPassword);
    await logIn(student, email, originalPassword);
    await expect(student).toHaveURL(/\/students\/profile$/);
    await expect(student.getByText("Recovery Flow Student").first()).toBeVisible();

    await admin.getByPlaceholder("Поиск по имени или email...").fill(email);
    const studentRow = admin.getByRole("row").filter({ hasText: email });
    await studentRow.getByRole("link", { name: /Редактировать/ }).click();
    await admin.getByRole("heading", { name: "Восстановить доступ к аккаунту" }).waitFor();
    await admin.getByLabel(/^Ваш текущий пароль администратора/).fill(operatorPassword);
    await admin.getByLabel(/^Новый пароль пользователя/).fill(resetPassword);
    await admin.getByLabel(/^Подтвердите новый пароль пользователя/).fill(resetPassword);
    admin.once("dialog", dialog => void dialog.accept());
    await admin.getByRole("button", { name: "Сбросить пароль пользователя" }).click();
    await expect(admin.getByText("Пароль изменён и старые сессии отозваны", { exact: false })).toBeVisible();

    await student.reload();
    await expect(student).toHaveURL(/\/login$/);
    await logIn(student, email, resetPassword);
    await expect(student).toHaveURL(/\/change-password$/);
    expect((await student.request.get("/api/students/profile")).status()).toBe(403);
    await student.goto("/students/profile");
    await expect(student).toHaveURL(/\/change-password$/);
    await changePassword(student, resetPassword, finalPassword);
    await logIn(student, email, finalPassword);
    await expect(student).toHaveURL(/\/students\/profile$/);
    await expect(student.getByText("Recovery Flow Student").first()).toBeVisible();
  } finally {
    await Promise.all([studentContext.close(), adminContext.close()]);
  }
});

test("student can correct a rejected resume, resubmit it and withdraw consent without public exposure", async ({ browser, request }) => {
  const studentContext = await browser.newContext();
  const moderatorContext = await browser.newContext();
  const student = await studentContext.newPage();
  const moderator = await moderatorContext.newPage();
  const admin = await moderatorContext.newPage();
  const studentName = "Resume Flow Student";
  const studentEmail = "resume-flow.e2e@example.org";
  const temporaryPassword = "resume-temporary-2026";
  const studentPassword = "resume-personal-2026";
  const firstProject = "QA Resume Initial Project";
  const revisedProject = "QA Resume Revised Project";
  const note = "Уточни описание проекта для QA";
  const reviewCard = (project: string) => moderator.getByText(`Проекты: ${project}`, { exact: true }).locator("..");

  try {
    await createStudent(admin, studentEmail, temporaryPassword, studentName);
    await logIn(student, studentEmail, temporaryPassword);
    await changePassword(student, temporaryPassword, studentPassword);
    await logIn(student, studentEmail, studentPassword);
    await expect(student).toHaveURL(/\/students\/profile$/);
    const add = student.getByRole("button", { name: "Добавить резюме", exact: true });
    const correct = student.getByRole("button", { name: "Исправить ошибки в резюме", exact: true });
    await add.click();
    await student.getByRole("textbox", { name: "ФИО", exact: true }).fill(studentName);
    await student.getByRole("textbox", { name: "Город", exact: true }).fill("Bishkek");
    await student.getByRole("textbox", { name: "Название проекта", exact: true }).fill(firstProject);
    await student.getByRole("checkbox", { name: /Я согласен на рассмотрение резюме/ }).check();
    const submit = student.getByRole("button", { name: /^(Создать резюме|Отправить изменения на проверку)$/ });
    await submit.click();
    await expect(student.getByText("Резюме: Ожидает проверки")).toBeVisible();

    await logIn(moderator, "resume-moderator.e2e@example.org", "resume-moderator-e2e-2026-password", "staff");
    await expect(moderator).toHaveURL(/\/admin\//);
    await moderator.goto("/admin/resumes");
    const original = reviewCard(firstProject);
    await expect(original.getByRole("heading", { name: studentName, exact: true })).toBeVisible();
    await original.getByRole("textbox", { name: "Комментарий модератора" }).fill(note);
    await original.getByRole("button", { name: "Отклонить", exact: true }).click();
    await expect(moderator.getByRole("status")).toContainText("Резюме отклонено");
    await expect(original).toHaveCount(0);

    await student.reload();
    await expect(student.getByText("Резюме: Отклонено")).toBeVisible();
    await correct.click();
    await expect(student.getByText(`Комментарий модератора: ${note}`, { exact: true })).toBeVisible();
    await student.getByRole("textbox", { name: "Название проекта", exact: true }).fill(revisedProject);
    await submit.click();
    await expect(student.getByText("Резюме: Ожидает проверки")).toBeVisible();

    await moderator.reload();
    const revised = reviewCard(revisedProject);
    await expect(revised.getByRole("heading", { name: studentName, exact: true })).toBeVisible();
    await expect(revised.getByText(`Комментарий: ${note}`, { exact: true })).toHaveCount(0);
    await revised.getByRole("button", { name: "Одобрить", exact: true }).click();
    await expect(moderator.getByRole("status")).toContainText("Резюме одобрено");
    const guestSearch = await request.get(`/api/search?q=${encodeURIComponent(revisedProject)}`);
    expect(guestSearch.status()).toBe(200);
    expect(await guestSearch.json()).toEqual([]);

    await student.reload();
    await expect(student.getByText("Резюме: Одобрено")).toBeVisible();
    await student.getByRole("button", { name: "Отозвать резюме", exact: true }).click();
    await expect(add).toBeVisible();
    await student.reload();
    await expect(add).toBeVisible();
    await moderator.reload();
    await moderator.getByRole("textbox", { name: "Статус", exact: true }).click();
    await moderator.getByRole("option", { name: "Отозваны", exact: true }).click();
    await expect(reviewCard(revisedProject).getByText("Согласие на возможную публикацию: Нет", { exact: true })).toBeVisible();
  } finally {
    await Promise.all([studentContext.close(), moderatorContext.close()]);
  }
});
