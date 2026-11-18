import { expect, test } from "@playwright/test";

test("admin creates staff member, edits and archives public profile", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByPlaceholder("E-mail").fill("admin.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("admin-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);
  await page.goto("/admin/teachers/create");
  await expect(page.getByRole("heading", { name: "Добавить преподавателя/сотрудника" })).toBeVisible();
  // Mantine appends a visible required-marker to the label, so exact "ФИО"
  // is not a stable accessible name. The placeholder is specific to this form.
  await page.getByPlaceholder("Иванов Иван Иванович").fill("QA Example Lecturer");
  await page.getByLabel("Должность").fill("Lecturer");
  await page.getByLabel("Email").fill("lecturer-qa@example.org");
  const [createdResponse] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === "/api/admin/teachers" && r.request().method() === "POST"),
    page.getByRole("button", { name: "Сохранить", exact: true }).click(),
  ]);
  expect(createdResponse.status(), await createdResponse.text()).toBe(201);
  const created = await createdResponse.json();
  expect(created.is_active).toBe(true);
  const publicUrl = `${process.env.E2E_BACKEND_ORIGIN || "http://localhost:18000"}/api/admin/teachers/public`;
  const visible = async () => (await (await page.request.get(publicUrl)).json()).some((t: { id: number }) => t.id === created.id);
  expect(await visible()).toBe(true);

  await page.goto(`/admin/teachers/${created.id}/edit`);
  await page.getByLabel("Должность").fill("Senior Lecturer");
  const [updatedResponse] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === `/api/admin/teachers/${created.id}` && r.request().method() === "PUT"),
    page.getByRole("button", { name: "Сохранить изменения" }).click(),
  ]);
  expect(updatedResponse.status(), await updatedResponse.text()).toBe(200);
  expect((await updatedResponse.json()).role).toBe("Senior Lecturer");

  page.once("dialog", dialog => dialog.accept());
  await page.goto("/admin/teachers");
  const row = page.getByRole("row").filter({ hasText: "QA Example Lecturer" });
  await expect(row).toContainText("Senior Lecturer");
  const [archived] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === `/api/admin/teachers/${created.id}` && r.request().method() === "DELETE"),
    row.getByTitle("В архив").click(),
  ]);
  expect(archived.status(), await archived.text()).toBe(200);
  expect(await visible()).toBe(false);
  await expect(row).toContainText("В архиве");

  page.once("dialog", dialog => dialog.accept());
  const [restored] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === `/api/admin/teachers/${created.id}/restore` && r.request().method() === "POST"),
    row.getByTitle("Восстановить").click(),
  ]);
  expect(restored.status(), await restored.text()).toBe(200);
  expect((await restored.json()).is_active).toBe(true);
  expect(await visible()).toBe(true);
});
