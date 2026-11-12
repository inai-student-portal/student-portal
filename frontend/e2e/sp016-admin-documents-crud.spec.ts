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

});
