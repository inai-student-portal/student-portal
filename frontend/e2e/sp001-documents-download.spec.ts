import { expect, test } from "@playwright/test";

const documents = [{
  id: 42, title: "Учебный документ", description: "Проверочный PDF",
  file_path: "/uploads/documents/schedule.pdf", file_name: "schedule.pdf",
  file_size: 1024, download_count: 2, is_published: true,
}];

for (const path of [
  "/students/documents",
  "/students/schedule",
  "/students/exams",
  "/students/projects",
]) {
  test(`public documents on ${path} use keyboard-accessible native download links`, async ({ page }) => {
    await page.route("**/api/admin/documents/public*", async route => {
      await route.fulfill({
        status: 200, contentType: "application/json",
        body: JSON.stringify(documents),
      });
    });
    await page.goto(path);
    const link = page.getByRole("link", { name: /Скачать/ });
    await expect(link).toHaveAttribute("href", /\/api\/admin\/documents\/public\/42\/file$/);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noopener/);
    await link.focus();
    await expect(link).toBeFocused();
  });
}
