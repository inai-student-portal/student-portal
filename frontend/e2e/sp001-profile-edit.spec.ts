import { expect, test } from "@playwright/test";

test("student edits personal name and it persists through reload; academic records stay locked", async ({ page }) => {
  await page.goto("/login");
  await page.getByPlaceholder("E-mail").fill("student.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("student-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/students\/profile/);

  const name = page.getByRole("textbox", { name: "ФИО", exact: true }).first();
  await expect(name).toBeDisabled();
  await expect(page.getByRole("textbox", { name: "Группа", exact: true }).first()).toHaveAttribute("readonly", "");

  await page.getByRole("button", { name: "Изменить личные данные" }).click();
  await expect(name).toBeEnabled();
  await name.fill("E2E Updated Student");
  await page.getByRole("textbox", { name: "Краткое имя", exact: true }).fill("Updated Student");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.getByText("Изменения сохранены.")).toBeVisible();
  await expect(name).toBeDisabled();
  await page.reload();
  await expect(page.getByRole("textbox", { name: "ФИО", exact: true }).first()).toHaveValue("E2E Updated Student");

  // Browser tests share one disposable seeded database; restore the identity
  // so later student/admin journeys start from their expected baseline.
  await page.getByRole("button", { name: "Изменить личные данные" }).click();
  await page.getByRole("textbox", { name: "ФИО", exact: true }).first().fill("E2E Student");
  await page.getByRole("textbox", { name: "Краткое имя", exact: true }).fill("");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.getByText("Изменения сохранены.")).toBeVisible();
});
