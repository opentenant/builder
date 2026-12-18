import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  timeout: 10 * 60_000,              /* the tenant test waits for a real terraform + helm run */
  expect: { timeout: 30_000 },
  workers: 1,                        /* host and tenant share one platform and one cluster */
  fullyParallel: false,
  retries: 0,                        /* the tests change cluster state, a silent retry would hide real failures */
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    video: "on",
    baseURL: process.env.UI_URL ?? "http://127.0.0.1:5173",
    trace: "retain-on-failure",
    screenshot: "on",
    /* the scene is WebGL: headless runners have no GPU, so use the software renderer */
    launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
