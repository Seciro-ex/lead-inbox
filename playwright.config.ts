import { defineConfig, devices } from "@playwright/test";
import { PIN, PORT, SECRET } from "./tests/e2e/constants";

// The browser tests start the real production build with made-up keys, and every request to the
// database, Gemini or Telegram is replaced inside the browser, so nothing real is touched.
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 40_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, channel: "msedge", locale: "lv-LV", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: "msedge", viewport: { width: 1280, height: 800 } } },
    { name: "phone", use: { ...devices["Pixel 7"], channel: "msedge" } },
  ],
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 300_000,
    reuseExistingServer: true,
    env: {
      SUPABASE_URL: "http://127.0.0.1:9",
      SUPABASE_SECRET_KEY: "not-a-real-key",
      GEMINI_API_KEY: "not-a-real-key",
      TELEGRAM_BOT_TOKEN: "not-a-real-token",
      TELEGRAM_CHAT_ID: "1",
      INBOX_PIN: PIN,
      SESSION_SECRET: SECRET,
    },
  },
});
