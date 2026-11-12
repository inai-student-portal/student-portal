import { defineConfig, devices } from "@playwright/test";
import { randomUUID } from "node:crypto";
import path from "node:path";

const backendDir = path.resolve(__dirname, "../backend");
const runId = randomUUID();
const externalServers = process.env.E2E_EXTERNAL_SERVERS === "1";
const browserOrigin = process.env.E2E_FRONTEND_ORIGIN || "http://localhost:13000";
const backendOrigin = process.env.E2E_BACKEND_ORIGIN || "http://localhost:18000";
if (externalServers && (browserOrigin !== "http://localhost:13000" || backendOrigin !== "http://localhost:18000")) {
  throw new Error("Docker E2E tests must use the isolated gateway namespace on ports 13000 and 18000");
}

export default defineConfig({
  testDir: "./e2e",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  retries: 0,
  workers: 1, // Integration flows intentionally share only a disposable E2E DB.
  reporter: process.env.CI ? [["list"], ["html", { open: "never", outputFolder: "test-results/html" }]] : "list",
  // Keep raw artifacts separate from the HTML report so the reporter never deletes them.
  outputDir: "test-results/artifacts",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: browserOrigin,
    actionTimeout: 12_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: externalServers ? [] : [
    {
      // A new isolated SQLite file and upload directory per Playwright run.
      // We never touch backend/student_portal.db or the local preview containers.
      command: "python scripts/seed_e2e.py && python -m uvicorn src.main:app --host 127.0.0.1 --port 18000",
      cwd: backendDir,
      url: backendOrigin + "/health",
      timeout: 90_000,
      reuseExistingServer: false,
      env: {
        DATABASE_URL: `sqlite:///./.e2e-runs/e2e-${runId}.db`,
        UPLOAD_DIR: `.e2e-runs/uploads-${runId}`,
        SECRET_KEY: "e2e-private-run-key-only-not-production-2026-abcdefghijklmnopqrstuvwxyz",
        E2E_TEST_MODE: "1",
        MFA_ENCRYPTION_KEY: Buffer.alloc(32, 0x2a).toString("base64"),
        CORS_ORIGINS: browserOrigin,
        DEBUG: "true",
        COOKIE_SECURE: "false",
      },
    },
    {
      command: "npm run dev -- --hostname 127.0.0.1 --port 13000",
      cwd: __dirname,
      url: browserOrigin + "/login",
      timeout: 180_000,
      // Never reuse localhost:3000 or an existing service that could point
      // to real data. Occupied test ports must fail, not silently pass.
      reuseExistingServer: false,
      env: {
        NEXT_PUBLIC_API_URL: backendOrigin,
        INTERNAL_API_URL: backendOrigin,
      },
    },
  ],
});
