import { expect, test, type Browser, type Page } from "@playwright/test";

const backendOrigin = process.env.E2E_BACKEND_ORIGIN || "http://localhost:18000";
const frontendOrigin = process.env.E2E_FRONTEND_ORIGIN || "http://localhost:13000";

async function signIn(page: Page, email: string, password: string, audience: "student" | "staff" = "student") {
  await page.goto(audience === "staff" ? "/admin/login" : "/login");
  await page.getByPlaceholder("E-mail").fill(email);
  await page.getByPlaceholder("Пароль").fill(password);
  await page.getByRole("button", { name: "Войти" }).click();
}

async function withIdentity(
  browser: Browser, email: string, password: string, home: RegExp,
  action: (page: Page) => Promise<void>,
) {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await signIn(page, email, password, home.source.includes("admin") ? "staff" : "student");
    await expect(page).toHaveURL(home);
    await action(page);
  } finally {
    await context.close();
  }
}

test("forged or revoked cookies cannot open admin or student private pages", async ({ page }) => {
  await page.context().addCookies([{
    name: "auth_token", value: "fake.jwt.value", url: frontendOrigin,
  }]);
  await page.goto("/admin/dashboard");
  await expect(page).toHaveURL(/\/admin\/login$/);
  await page.goto("/students/profile");
  await expect(page).toHaveURL(/\/login/);
});

test("student identity never reaches admin UI or privileged APIs", async ({ browser }) => {
  await withIdentity(
    browser, "student.e2e@example.org", "student-e2e-2026-password",
    /\/students\/profile/,
    async page => {
      await page.goto("/admin/dashboard");
      await expect(page).toHaveURL(/\/students\/profile/);
      await page.goto("/admin/users");
      await expect(page).toHaveURL(/\/students\/profile/);
      const forbidden = await page.request.get(`${backendOrigin}/api/admin/users`);
      expect(forbidden.status()).toBe(403);
    },
  );
});

test("staff editors can open only their assigned CMS area", async ({ browser }) => {
  await withIdentity(
    browser, "news-editor.e2e@example.org", "news-editor-e2e-2026-password",
    /\/admin\/news/,
    async page => {
      await page.goto("/admin/events");
      await expect(page).toHaveURL(/\/admin\/news/);
      await page.goto("/admin/users");
      await expect(page).toHaveURL(/\/admin\/news/);
      expect((await page.request.get(`${backendOrigin}/api/admin/users`)).status()).toBe(403);
    },
  );
  await withIdentity(
    browser, "events-editor.e2e@example.org", "events-editor-e2e-2026-password",
    /\/admin\/events/,
    async page => {
      await page.goto("/admin/news");
      await expect(page).toHaveURL(/\/admin\/events/);
    },
  );
  await withIdentity(
    browser, "resume-moderator.e2e@example.org", "resume-moderator-e2e-2026-password",
    /\/admin\/resumes/,
    async page => {
      await page.goto("/admin/dashboard");
      await expect(page).toHaveURL(/\/admin\/resumes/);
    },
  );
});

test("admin retains access after validated login", async ({ browser }) => {
  await withIdentity(
    browser, "admin.e2e@example.org", "admin-e2e-2026-password",
    /\/admin\/dashboard/,
    async page => {
      await page.goto("/admin/users");
      await expect(page).toHaveURL(/\/admin\/users/);
      expect((await page.request.get(`${backendOrigin}/api/admin/users`)).status()).toBe(200);
    },
  );
});
