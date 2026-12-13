import { expect, test } from "@playwright/test";

test("HISSA AI-powered complete workflow: demo, AI insights, AI assistant, smart entry, receipt scanner, persistence, zero errors", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const serverErrors: string[] = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(err.message));
  page.on("response", (res) => {
    if (res.status() >= 500) serverErrors.push(`${res.status()} ${res.url()}`);
  });

  // 1. Landing -> 1-click Demo Login
  await page.goto("/");
  await expect(page.getByRole("button", { name: /Explore Live Demo/i })).toBeVisible();
  await page.getByRole("button", { name: /Explore Live Demo/i }).click();
  await page.waitForURL("**/dashboard");
  await expect(page.getByText(/Hey Neev/i)).toBeVisible();

  // 2. Navigate to AI Assistant page and test real ledger queries
  await page.goto("/assistant");
  await expect(page.getByRole("heading", { name: /AI Expense Assistant/i })).toBeVisible();
  await page.getByRole("button", { name: "Who owes me money?" }).click();
  await expect(page.locator("text=Source:").first()).toBeVisible({ timeout: 25_000 });
  await page.getByRole("button", { name: "Show our pending settlements." }).click();
  await expect(page.locator("text=Source:").nth(1)).toBeVisible({ timeout: 25_000 });
  await expect(page.locator("div.whitespace-pre-line", { hasText: /Flat 304/i }).first()).toBeVisible();

  // 3. Navigate to AI Insights Dashboard and verify analytics, budgets, & smart settlements
  await page.goto("/insights");
  await expect(page.getByRole("heading", { name: /AI Insights Dashboard/i })).toBeVisible();
  await expect(page.getByText("AI-Generated Financial Insights")).toBeVisible();
  await expect(page.getByText("Smart Budget Recommendations & Alerts")).toBeVisible();
  await expect(page.getByText("Smart Settlement Assistant")).toBeVisible();

  // 4. Test Smart Expense Entry ("I paid ₹2000 for dinner for four friends.") -> Review -> Save -> Persist
  await page.getByRole("button", { name: /Smart Entry \/ Scan Receipt/i }).click();
  await page
    .getByPlaceholder(/I paid ₹2000 for dinner for four friends/i)
    .fill("I paid ₹2000 for dinner for four friends.");
  await page.getByRole("button", { name: "Fill", exact: true }).click();
  await expect(page.getByPlaceholder("0.00")).toHaveValue("2000", { timeout: 20_000 });
  await expect(page.getByText(/Review/i).first()).toBeVisible();

  // Also test AI Receipt Scanner with a text receipt upload before saving
  const fileInput = page.locator('input[type="file"]');
  await fileInput.setInputFiles({
    name: "truffles-receipt.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("TRUFFLES KORAMANGALA\nDate: 2026-12-10\nBurgers & Fries 1200.00\nGrand Total: ₹2000.00"),
  });
  await expect(page.getByText(/Receipt Extracted/i)).toBeVisible({ timeout: 20_000 });

  await page.getByRole("button", { name: /Save Expense/i }).click();
  await page.goto("/expenses");
  await expect(page.getByText("TRUFFLES KORAMANGALA").first()).toBeVisible();
  await page.reload();
  await expect(page.getByText("TRUFFLES KORAMANGALA").first()).toBeVisible();

  // 5. Verify all core routes still render cleanly
  for (const path of ["/groups", "/requests", "/lending", "/funds", "/recurring", "/travel", "/settings"]) {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
  }

  // 6. Mobile responsiveness check
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/insights");
  await expect(page.getByRole("heading", { name: /AI Insights Dashboard/i })).toBeVisible();
  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 2
  );
  expect(hasHorizontalOverflow).toBe(false);

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(serverErrors).toEqual([]);
});
