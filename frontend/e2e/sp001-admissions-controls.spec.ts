import { expect, test } from "@playwright/test";

for (const degree of ["Бакалавриат", "Магистратура"]) {
  test(`admission rules for ${degree} have a working contact destination and no fake media`, async ({ page }) => {
    await page.goto("/applicants/rules");
    await page.getByRole("button", { name: degree, exact: true }).click();
    await expect(page.getByRole("link", { name: "Контакты института" }))
      .toHaveAttribute("href", "/contacts");
    await expect(page.getByText("YouTube видео", { exact: true })).toHaveCount(0);
    await expect(page.getByText("ПРАВИЛА ПРИЕМА в INAI.kg", { exact: true })).toHaveCount(0);
  });
}
