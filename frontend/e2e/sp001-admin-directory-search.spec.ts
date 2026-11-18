import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page) {
  await page.goto("/admin/login");
  await page.getByPlaceholder("E-mail").fill("admin.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("admin-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);
}

test("staff, documents and partners admin search over all pages", async ({ page }) => {
  await signIn(page);
  const fixtures = [
    { path: "teachers", name: "Unique Teacher", field: "full_name", search: "Поиск по имени..." },
    { path: "documents", name: "Unique Document", field: "title", search: "Поиск по названию..." },
    { path: "partners", name: "Unique Partner", field: "title", search: "Поиск по названию..." },
  ] as const;

  for (const fixture of fixtures) {
    const requests: URLSearchParams[] = [];
    const rows = Array.from({ length: 51 }, (_, index) => {
      const title = index === 50 ? fixture.name : fixture.path + " " + index;
      return {
        id: index + 1,
        title, full_name: title, category: "teacher", role: "Преподаватель",
        order: index, is_active: true, is_published: false,
        photo: null, logo: null, link: null, short_desc: null,
        description: null, email: null, file_name: "file.pdf", file_size: 2048,
        download_count: 0,
      };
    });
    await page.route("**/api/admin/" + fixture.path + "?*", async route => {
      const params = new URL(route.request().url()).searchParams;
      requests.push(new URLSearchParams(params));
      const q = (params.get("search") || "").toLowerCase();
      const matched = rows.filter(item => !q || (item[fixture.field] || "").toLowerCase().includes(q));
      const skip = Number(params.get("skip") || 0);
      const limit = Number(params.get("limit") || 100);
      await route.fulfill({ status: 200, contentType: "application/json",
        body: JSON.stringify(matched.slice(skip, skip + limit)) });
    });
    await page.goto("/admin/" + fixture.path);
    await expect(page.getByRole("button", { name: "Загрузить ещё" })).toBeVisible();
    await page.getByRole("button", { name: "Загрузить ещё" }).click();
    await expect(page.getByText(fixture.name)).toBeVisible();
    await page.getByPlaceholder(fixture.search).fill("Unique");
    await expect(page.getByText(fixture.name)).toBeVisible();
    await expect.poll(() => requests.some(params => params.get("search") === "Unique")).toBe(true);
  }
});
