import { expect, test } from "@playwright/test";

test("admin can publish, edit and unpublish a partner", async ({ page }) => {
  await page.goto("/login");
  await page.getByPlaceholder("E-mail").fill("admin.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("admin-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);
  await page.goto("/admin/partners/create");
  await page.getByLabel("Название партнера").fill("QA Example Partner");
  await page.getByLabel("Краткое описание").fill("Initial partner info");
  await page.getByLabel("Ссылка на сайт").fill("https://example.org");

  const [response] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === "/api/admin/partners" && r.request().method() === "POST"),
    page.getByRole("button", { name: "Сохранить", exact: true }).click(),
  ]);
  expect(response.status(), await response.text()).toBe(201);
  const created = await response.json();
  expect(created.is_active).toBe(true);
  const publicUrl = `${process.env.E2E_BACKEND_ORIGIN || "http://localhost:18000"}/api/admin/partners/public`;
  const available = async () => (await (await page.request.get(publicUrl)).json()).some((p: { id: number }) => p.id === created.id);
  expect(await available()).toBe(true);

  await page.goto(`/admin/partners/${created.id}/edit`);
  await page.getByLabel("Краткое описание").fill("Updated partner info");
  await page.getByText("Активен", { exact: true }).click();
  const [updated] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === `/api/admin/partners/${created.id}` && r.request().method() === "PUT"),
    page.getByRole("button", { name: "Сохранить изменения" }).click(),
  ]);
  expect(updated.status(), await updated.text()).toBe(200);
  expect((await updated.json()).is_active).toBe(false);
  expect(await available()).toBe(false);

  page.once("dialog", dialog => dialog.accept());
  await page.goto("/admin/partners");
  const row = page.getByRole("row").filter({ hasText: "QA Example Partner" });
  await expect(row).toBeVisible();
  const [restored] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === `/api/admin/partners/${created.id}` && r.request().method() === "PUT"),
    row.getByTitle("Восстановить").click(),
  ]);
  expect(restored.status(), await restored.text()).toBe(200);
  expect((await restored.json()).is_active).toBe(true);
  expect(await available()).toBe(true);

  page.once("dialog", dialog => dialog.accept());
  const [archived] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === `/api/admin/partners/${created.id}` && r.request().method() === "DELETE"),
    row.getByTitle("В архив").click(),
  ]);
  expect(archived.status(), await archived.text()).toBe(204);
  await expect(row).toContainText("Неактивен");
  expect(await available()).toBe(false);
});
