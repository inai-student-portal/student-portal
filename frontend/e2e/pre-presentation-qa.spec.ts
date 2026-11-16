import { expect, test, type Page, type APIRequestContext } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readClubReturnPath } from "../src/lib/account-navigation";

const club = "/students/clubs/e2e-science";
const loginFromClub = "/login?" + new URLSearchParams({ next: club });

async function signIn(page: Page, email: string, password: string) {
  await page.getByPlaceholder("E-mail").fill(email);
  await page.getByPlaceholder("Пароль", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Войти", exact: true }).click();
}

async function asAdmin<T>(page: Page, callback: (context: APIRequestContext, backend: string) => Promise<T>) {
  const admin = await page.context().browser()!.newContext({
    extraHTTPHeaders: { Origin: process.env.E2E_FRONTEND_ORIGIN || "http://localhost:13000" },
  });
  try {
    const backend = process.env.E2E_BACKEND_ORIGIN || "http://localhost:18000";
    const login = await admin.request.post(backend + "/api/auth/login", {
      data: { email: "admin.e2e@example.org", password: "admin-e2e-2026-password" },
    });
    expect(login.ok()).toBeTruthy();
    return await callback(admin.request, backend);
  } finally {
    await admin.close();
  }
}

async function provisionAccount(page: Page, role: "student" | "teacher") {
  const account = {
    email: `qa-${role}-${randomUUID()}@example.org`,
    full_name: `QA ${role}`,
    password: "demo-only-temporary-password",
    role,
  };
  await asAdmin(page, async (request, backend) => {
    const created = await request.post(backend + "/api/admin/users", { data: account });
    expect(created.ok()).toBeTruthy();
  });
  return account;
}

async function rotateTemporaryPassword(page: Page, previous: string, next: string) {
  await page.getByLabel("Введите текущий пароль").fill(previous);
  await page.getByLabel("Введите новый пароль").fill(next);
  await page.getByLabel("Подтвердите пароль").fill(next);
  await page.getByRole("button", { name: "Изменить пароль", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Пароль изменён. Войдите с новым паролем." })).toBeVisible();
}

test("guest can sign in, replace the temporary password and apply from the original club", async ({ page }) => {
  const student = await provisionAccount(page, "student");
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(club);
  await expect(page.getByText("Войдите в аккаунт, чтобы подать заявку в клуб.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Повторить проверку" })).toHaveCount(0);
  await expect(page.locator("header").getByRole("link", { name: "Войти", exact: true })).toBeVisible();
  await page.locator("a").filter({ hasText: /^Войти$/ }).and(page.locator("a[href^='/login?next=']")).click();
  await expect(page).toHaveURL(url => url.pathname + url.search === loginFromClub);
  await signIn(page, student.email, student.password);
  await expect(page).toHaveURL(url => url.pathname === "/change-password" && url.searchParams.get("next") === club);
  const personal = "demo-only-personal-password";
  await rotateTemporaryPassword(page, student.password, personal);
  await expect(page).toHaveURL(url => url.pathname + url.search === loginFromClub);
  await signIn(page, student.email, personal);
  await expect(page).toHaveURL(new RegExp(club + "$"));
  await page.getByLabel("Контакт в Telegram или WhatsApp").fill("@prepared_student");
  await page.getByRole("button", { name: "Отправить заявку" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Заявка сохранена" })).toBeVisible();
  await expect(page.locator("header").getByRole("link", { name: "Личный кабинет", exact: true })).toHaveAttribute("href", "/students/profile");
});

test("teacher profile keeps personal actions and cannot access student forms or admin", async ({ page }) => {
  const teacher = await provisionAccount(page, "teacher");
  const personal = "demo-only-teacher-personal";
  await page.goto("/login");
  await signIn(page, teacher.email, teacher.password);
  await expect(page).toHaveURL(/\/change-password$/);
  await rotateTemporaryPassword(page, teacher.password, personal);
  const studentRequests: string[] = [];
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (["/api/clubs/my-clubs", "/api/students/resume"].includes(path)) studentRequests.push(path);
  });
  await signIn(page, teacher.email, personal);
  await expect(page).toHaveURL(/\/students\/profile$/);
  await expect(page.getByText("Преподаватель", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Изменить личные данные" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Выйти из аккаунта" })).toBeVisible();
  await expect(page.getByLabel("Группа", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Добавить резюме" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Подать заявку/ })).toHaveCount(0);
  expect(studentRequests).toEqual([]);
  await page.goto("/admin/dashboard");
  await expect(page).toHaveURL(/\/students\/profile$/);
  await page.goto(club);
  await expect(page.getByText("Подать заявку в клуб могут только студенты.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Отправить заявку" })).toHaveCount(0);
});

test("club continuation accepts a localized slug and ignores other destinations", () => {
  const query = (next: string) => "?" + new URLSearchParams({ next });
  expect(readClubReturnPath(query("/students/clubs/роботы"))).toBe("/students/clubs/" + encodeURIComponent("роботы"));
  for (const next of ["/admin/dashboard", "//example.org", "/students/clubs/%2e%2e", "/students/clubs/a%2fb"]) {
    expect(readClubReturnPath(query(next))).toBeNull();
  }
});

test("updated contact address drives both the public text and the map search", async ({ page }) => {
  const address = "Bishkek Demo Campus, 42 Test Street";
  await asAdmin(page, async (request, backend) => {
    const setting = await request.post(backend + "/api/admin/settings", {
      data: { key: "contact_address", value: address, category: "contacts", label: "Demo address" },
    });
    expect(setting.ok()).toBeTruthy();
  });
  await page.route("https://yandex.ru/map-widget/**", route => route.fulfill({ status: 200, body: "" }));
  await page.goto("/contacts");
  await expect(page.getByText(address, { exact: true }).first()).toBeVisible();
  const source = await page.getByTitle("Расположение INAI на карте").getAttribute("src");
  expect(new URL(source!).searchParams.get("text")).toBe(address);
  expect(new URL(source!).searchParams.has("ll")).toBe(false);
});

test("a partner logo really uploads and is displayed on its public card", async ({ page }) => {
  const title = "QA Partner with uploaded logo";
  await asAdmin(page, async (request, backend) => {
    const logo = await request.post(backend + "/api/admin/upload/partners", {
      multipart: { file: {
        name: "test-partner.png",
        mimeType: "image/png",
        buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGOskDNiYGBgYmBgYGBgAAAJ0ADMTiF1mAAAAABJRU5ErkJggg==", "base64"),
      } },
    });
    expect(logo.ok()).toBeTruthy();
    const created = await request.post(backend + "/api/admin/partners", {
      data: { title, logo: (await logo.json()).url, is_active: true },
    });
    expect(created.ok()).toBeTruthy();
  });
  await page.goto("/about/partners");
  const image = page.getByRole("img", { name: title });
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate(node => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
});

test("past events are discoverable without publishing an archived entry", async ({ page }) => {
  await asAdmin(page, async (request, backend) => {
    for (const [title, event_date, status] of [
      ["QA Past public event", "2020-01-01", "published"],
      ["QA Future public event", "2099-01-01", "published"],
      ["QA Archived event", "2020-01-01", "archived"],
    ]) {
      const created = await request.post(backend + "/api/admin/events", {
        data: { title, event_date, status, content: "Isolated browser test" },
      });
      expect(created.ok()).toBeTruthy();
    }
  });
  await page.goto("/events");
  await page.getByRole("button", { name: "Прошедшие", exact: true }).click();
  await expect(page.getByRole("heading", { name: "QA Past public event" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "QA Future public event" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "QA Archived event" })).toHaveCount(0);
  await page.getByRole("button", { name: "Предстоящие", exact: true }).click();
  await expect(page.getByRole("heading", { name: "QA Future public event" })).toBeVisible();
});
