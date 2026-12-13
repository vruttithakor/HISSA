import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  timeout: 60_000,
  use: {
    baseURL: "http://localhost:3000",
    headless: true,
    launchOptions: {
      executablePath: "C:\\Users\\vrutt\\AppData\\Local\\Google\\Chrome\\Application\\chrome.exe",
    },
  },
});
