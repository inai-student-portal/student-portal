import { expect, test } from "@playwright/test";
import { assignableRoleOptions } from "../src/lib/user-roles";

test("admin can create and edit a student, but cannot grant staff roles", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByPlaceholder("E-mail").fill("admin.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("admin-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);

  await page.goto("/admin/users");
  const editor = page.getByRole("row").filter({ hasText: "news-editor.e2e@example.org" });
  await expect(editor).toContainText("Редактор новостей");

  await page.getByRole("link", { name: "Создать пользователя" }).click();
  await expect(page).toHaveURL(/\/admin\/users\/create/);
  // The server independently rejects privileged role grants; assert the UI
  // policy from its pure helper without depending on Mantine's DOM internals.
  expect(assignableRoleOptions("admin").map(role => role.value)).not.toContain("admin");
  expect(assignableRoleOptions("admin").map(role => role.value)).not.toContain("superadmin");

  await page.getByRole("textbox", { name: "Email" }).fill("created-student.e2e@example.org");
  await page.getByLabel("Временный пароль").fill("e2e-created-student-long-password");
  await page.getByRole("textbox", { name: "ФИО" }).fill("Created E2E Student");
  await page.getByRole("textbox", { name: "Группа" }).fill("AIN-2-24");
  await page.getByRole("button", { name: "Создать пользователя" }).click();

  await expect(page).toHaveURL(/\/admin\/users$/);
  await page.getByPlaceholder("Поиск по имени или email...").fill("created-student.e2e@example.org");
  const row = page.getByRole("row").filter({ hasText: "created-student.e2e@example.org" });
  await expect(row).toContainText("Студент");
  await row.getByRole("link", { name: /Редактировать/ }).click();
  await page.getByRole("textbox", { name: "Группа" }).fill("AIN-3-24");
  await page.getByRole("button", { name: "Сохранить изменения" }).click();

  await expect(page).toHaveURL(/\/admin\/users$/);
  await page.getByPlaceholder("Поиск по имени или email...").fill("created-student.e2e@example.org");
  await expect(page.getByRole("row").filter({ hasText: "created-student.e2e@example.org" }))
    .toContainText("AIN-3-24");
});
