import { expect, test } from "@playwright/test";

test("admin settings are persisted but private keys are never made public", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByPlaceholder("E-mail").fill("admin.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("admin-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);
  await page.goto("/admin/settings");

  await page.getByRole("textbox", { name: "Ключ", exact: true }).fill("qa_private_note");
  await page.getByRole("textbox", { name: "Значение", exact: true }).fill("draft");
  const [createdResponse] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === "/api/admin/settings" && r.request().method() === "POST"),
    page.getByRole("button", { name: "Создать настройку" }).click(),
  ]);
  expect(createdResponse.status(), await createdResponse.text()).toBe(201);
  const created = await createdResponse.json();
  expect(created.key).toBe("qa_private_note");
  await expect(page.getByRole("textbox", { name: "qa_private_note" })).toHaveValue("draft");
  await page.getByRole("textbox", { name: "qa_private_note" }).fill("approved");
  const [bulk] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === "/api/admin/settings/bulk-update" && r.request().method() === "POST"),
    page.getByRole("button", { name: "Сохранить изменения" }).click(),
  ]);
  expect(bulk.status(), await bulk.text()).toBe(200);
  await page.reload();
  await expect(page.getByRole("textbox", { name: "qa_private_note" })).toHaveValue("approved");
  const publicUrl = `${process.env.E2E_BACKEND_ORIGIN || "http://localhost:18000"}/api/admin/settings/public`;
  const publicResponse = await page.request.get(publicUrl);
  expect(publicResponse.status()).toBe(200);
  expect(JSON.stringify(await publicResponse.json())).not.toContain("qa_private_note");
  page.once("dialog", dialog => dialog.accept());
  const [deleted] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === `/api/admin/settings/${created.id}` && r.request().method() === "DELETE"),
    page.getByRole("button", { name: "Удалить qa_private_note" }).click(),
  ]);
  expect(deleted.status(), await deleted.text()).toBe(200);
  await expect(page.getByRole("textbox", { name: "qa_private_note" })).toHaveCount(0);
});
