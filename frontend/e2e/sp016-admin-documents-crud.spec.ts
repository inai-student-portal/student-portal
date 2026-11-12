import { expect, test } from "@playwright/test";

test("admin uploads an actual document before publishing", async ({ page }) => {
  await page.goto("/login");
  await page.getByPlaceholder("E-mail").fill("admin.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("admin-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);
  await page.goto("/admin/documents/create");
  await page.getByLabel("Название документа").fill("QA Test Documentation");
  await page.getByLabel("Описание").fill("Test-only file, not INAI records");
  const [uploaded] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === "/api/admin/upload/documents" && r.request().method() === "POST"),
    page.locator('input[type="file"]').setInputFiles({
      name: "qa-document.txt", mimeType: "text/plain",
      buffer: Buffer.from("Isolated test-only text document\n"),
    }),
  ]);
  expect(uploaded.status(), await uploaded.text()).toBe(200);
  await expect(page.getByText(/Файл загружен: qa-document\.txt/)).toBeVisible();
  const [saved] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === "/api/admin/documents" && r.request().method() === "POST"),
    page.getByRole("button", { name: "Сохранить", exact: true }).click(),
  ]);
  expect(saved.status(), await saved.text()).toBe(201);
  const created = await saved.json();
  expect(created.is_published).toBe(false);
  expect(created.file_path).toMatch(/^\/uploads\/documents\//);
  const publicUrl = `${process.env.E2E_BACKEND_ORIGIN || "http://localhost:18000"}/api/admin/documents/public/${created.id}`;
  expect((await page.request.get(publicUrl)).status()).toBe(404);
  await page.goto(`/admin/documents/${created.id}/edit`);
  await expect(page.getByLabel("Название документа")).toHaveValue("QA Test Documentation");
  await page.getByText("Опубликовать документ", { exact: true }).click();
  const [updated] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === `/api/admin/documents/${created.id}` && r.request().method() === "PUT"),
    page.getByRole("button", { name: "Сохранить изменения" }).click(),
  ]);
  expect(updated.status(), await updated.text()).toBe(200);
  expect((await updated.json()).is_published).toBe(true);
  expect((await page.request.get(publicUrl)).status()).toBe(200);
  page.once("dialog", dialog => dialog.accept());
  await page.goto("/admin/documents");
  const row = page.getByRole("row").filter({ hasText: "QA Test Documentation" });
  await expect(row).toBeVisible();
  const [deleted] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === `/api/admin/documents/${created.id}` && r.request().method() === "DELETE"),
    row.getByTitle("В архив").click(),
  ]);
  expect(deleted.status(), await deleted.text()).toBe(204);
  await expect(row).toContainText("Неактивно");
  expect((await page.request.get(publicUrl)).status()).toBe(404);

  page.once("dialog", dialog => dialog.accept());
  const [restored] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === `/api/admin/documents/${created.id}` && r.request().method() === "PUT"),
    row.getByTitle("Восстановить").click(),
  ]);
  expect(restored.status(), await restored.text()).toBe(200);
  const state = await restored.json();
  expect(state.is_active).toBe(true);
  expect(state.is_published).toBe(false);
  expect((await page.request.get(publicUrl)).status()).toBe(404);

});
