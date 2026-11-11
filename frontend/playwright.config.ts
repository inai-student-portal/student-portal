import { defineConfig, devices } from "@playwright/test";
import path from "node:path";

const backendDir = path.resolve(__dirname, "../backend");

export default defineConfig({
  testDir: "./e2e",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  retries: 0,
  workers: 1,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://localhost:3000",
    actionTimeout: 12_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    ...devices["Desktop Chrome"],
  },
  webServer: [
    {
      command: "python setup.py && PYTHONPATH=. python scripts/seed_e2e.py && python -m uvicorn src.main:app --host 127.0.0.1 --port 8000",
      cwd: backendDir,
      url: "http://localhost:8000/health",
      timeout: 90_000,
      reuseExistingServer: false,
      env: {
        DATABASE_URL: "sqlite:///./e2e_test.db",
        SECRET_KEY: "e2e-private-run-key-only-not-production-2026-abcdefghijklmnopqrstuvwxyz",
        E2E_TEST_MODE: "1",
        // Deterministic test-only key; never configure this value for a real environment.
        MFA_ENCRYPTION_KEY: Buffer.alloc(32, 0x2a).toString("base64"),
        CORS_ORIGINS: "http://localhost:3000",
        DEBUG: "true",
      },
    },
    {
      command: "npm run dev -- --hostname 127.0.0.1",
      cwd: __dirname,
      url: "http://localhost:3000/login",
      timeout: 120_000,
      reuseExistingServer: !process.env.CI,
      env: {
        NEXT_PUBLIC_API_URL: "http://localhost:8000",
      },
    },
  ],
});
