import { test, expect, type Response } from "@playwright/test";

test("admin program form creates, edits, publishes, archives and restores real data", async ({ page }) => {
  await page.goto("/login");
  await page.getByPlaceholder("E-mail").fill("admin.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("admin-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);
  await page.goto("/admin/programs/create");
  await expect(page.getByRole("heading", { name: "Добавить программу" })).toBeVisible();
  await page.getByLabel("Название программы").fill("QA Program Lifecycle");
  await page.getByLabel("Slug (URL)").fill("qa-program-lifecycle");
  await page.getByPlaceholder("Краткое описание программы").fill("An actual browser-created program");
  await expect(page.getByPlaceholder("Краткое описание программы"))
    .toHaveValue("An actual browser-created program");
  await page.getByPlaceholder("Название навыка").fill("Algorithms");
  // Select has an initial UI value; explicitly choose one to assert the
  // Mantine field is committed before submitting the browser form.
  await page.getByRole("textbox", { name: "Категория" }).click();
  await page.getByRole("option", { name: "Бакалавриат" }).click();

  const invalidFields = await page.locator("form").evaluate(form =>
    Array.from(form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select"))
      .filter(input => !input.checkValidity())
      .map(input => ({ label: input.getAttribute("aria-label") || input.getAttribute("name") || input.getAttribute("placeholder"),
        validation: input.validationMessage }))
  );
  expect(invalidFields, "Browser-native validation must allow submit").toEqual([]);

  const dialogs: string[] = [];
  page.on("dialog", dialog => {
    dialogs.push(dialog.message());
    void dialog.accept();
  });
  let createdResponse: Response;
  try {
    [createdResponse] = await Promise.all([
      page.waitForResponse(r => new URL(r.url()).pathname === "/api/admin/programs" && r.request().method() === "POST", { timeout: 8000 }),
      page.getByRole("button", { name: "Сохранить", exact: true }).click(),
    ]);
  } catch (error) {
    throw new Error(`Program form did not send POST. Alerts: ${JSON.stringify(dialogs)}; ${String(error)}`);
  }
  expect(createdResponse.status(), await createdResponse.text()).toBe(201);
  const created = await createdResponse.json();
  expect(created.skills).toContain("Algorithms");
  expect(created.is_published).toBe(false);
  await expect(page).toHaveURL(/\/admin\/programs$/);
  const publicUrl = `${process.env.E2E_BACKEND_ORIGIN || "http://localhost:18000"}/api/admin/programs/public/qa-program-lifecycle`;
  expect((await page.request.get(publicUrl)).status()).toBe(404);

  await page.goto(`/admin/programs/${created.id}/edit`);
  await expect(page.getByLabel("Название программы")).toHaveValue("QA Program Lifecycle");
  await page.getByPlaceholder("Краткое описание программы").fill("Published updated program");
  await expect(page.getByPlaceholder("Краткое описание программы"))
    .toHaveValue("Published updated program");
  await page.getByText("Опубликовать программу", { exact: true }).click();
  const [updateResponse] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === `/api/admin/programs/${created.id}` && r.request().method() === "PUT"),
    page.getByRole("button", { name: "Сохранить изменения" }).click(),
  ]);
  expect(updateResponse.status(), await updateResponse.text()).toBe(200);
  expect((await updateResponse.json()).is_published).toBe(true);
  const publicResponse = await page.request.get(publicUrl);
  expect(publicResponse.status()).toBe(200);
  expect((await publicResponse.json()).description).toBe("Published updated program");

  await page.goto("/admin/programs");
  const row = page.getByRole("row").filter({ hasText: "QA Program Lifecycle" });
  await expect(row).toBeVisible();
  const [deleted] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === `/api/admin/programs/${created.id}` && r.request().method() === "DELETE"),
    row.getByTitle("В архив").click(),
  ]);
  expect(deleted.status(), await deleted.text()).toBe(204);
  await expect(row).toContainText("Неактивно");
  expect((await page.request.get(publicUrl)).status()).toBe(404);

  const [restored] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === `/api/admin/programs/${created.id}` && r.request().method() === "PUT"),
    row.getByTitle("Восстановить").click(),
  ]);
  expect(restored.status(), await restored.text()).toBe(200);
  expect((await restored.json()).is_published).toBe(false);
  await expect(row).toContainText("Черновик");
  expect((await page.request.get(publicUrl)).status()).toBe(404);
});
