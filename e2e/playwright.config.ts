import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "**/*.spec.ts",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:5173",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "desktop-chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "mobile-chromium",
      use: { ...devices["Pixel 7"], viewport: { width: 360, height: 800 } },
    },
  ],
  webServer: {
    command: "pnpm --filter client exec vite --host 127.0.0.1 --port 5173 --strictPort",
    cwd: process.cwd(),
    url: "http://127.0.0.1:5173/customer",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
