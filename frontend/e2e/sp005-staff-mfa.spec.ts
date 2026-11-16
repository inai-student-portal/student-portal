import { createHmac } from "node:crypto";
import { expect, test } from "@playwright/test";

// Test-only implementation of RFC 6238; actual verification stays in FastAPI.
function generateTotp(secret: string): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let value = 0;
  let bits = 0;
  const bytes: number[] = [];
  for (const char of secret.toUpperCase().replace(/=+$/, "")) {
    const digit = alphabet.indexOf(char);
    if (digit < 0) throw new Error("Invalid base32 secret");
    value = (value << 5) | digit;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((value >>> bits) & 255);
    }
  }
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const digest = createHmac("sha1", Buffer.from(bytes)).update(counter).digest();
  const offset = digest[digest.length - 1] & 15;
  const result = (digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return result.toString().padStart(6, "0");
}

test("admin enrolls 2FA in UI and enters using a one-use recovery code", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByPlaceholder("E-mail").fill("mfa-admin.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("mfa-admin-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);

  await page.goto("/admin/security");
  await expect(page.getByText("Подключить двухфакторную аутентификацию")).toBeVisible();
  await page.getByLabel("Текущий пароль").fill("mfa-admin-e2e-2026-password");
  await page.getByRole("button", { name: "Начать подключение" }).click();
  const secret = (await page.getByTestId("mfa-secret").innerText()).trim();
  expect(secret.length).toBeGreaterThanOrEqual(16);

  await page.getByLabel("6-значный код из приложения").fill(generateTotp(secret));
  await page.getByRole("button", { name: "Подтвердить и включить 2FA" }).click();
  await expect(page.getByRole("heading", { name: "Сохраните резервные коды" })).toBeVisible();

  const codes = (await page.locator('pre[aria-label="Резервные коды"]').innerText())
    .split(/\s+/).filter(Boolean);
  expect(codes).toHaveLength(8);

  await page.getByRole("link", { name: "Перейти ко входу" }).click();
  await page.getByPlaceholder("E-mail").fill("mfa-admin.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("mfa-admin-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page.getByText("Для этого аккаунта включена двухфакторная аутентификация.")).toBeVisible();
  await page.getByRole("button", { name: "Использовать резервный код" }).click();
  await page.getByLabel("Одноразовый резервный код").fill(codes[0]);
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);

  await page.goto("/admin/security");
  await expect(page.getByText("Осталось резервных кодов: 7.")).toBeVisible();
});

test("student cannot access staff MFA settings", async ({ page }) => {
  await page.goto("/login");
  await page.getByPlaceholder("E-mail").fill("student.e2e@example.org");
  await page.getByPlaceholder("Пароль").fill("student-e2e-2026-password");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/students\/profile/);
  await page.goto("/admin/security");
  await expect(page).toHaveURL(/\/students\/profile/);
  const result = await page.request.get("http://localhost:18000/api/auth/mfa/status");
  expect(result.status()).toBe(403);
});
