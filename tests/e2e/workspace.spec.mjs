import { test, expect } from "@playwright/test";

test("desktop workspace loads and runs the bundled Luau example", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  await expect(page).toHaveTitle(/Fairwell Luau Studio/);
  await expect(page.locator("#source-editor")).toBeVisible();
  await expect(page.locator("#run-script")).toBeEnabled();

  await page.locator("#run-script").click();
  await expect(page.locator("#runtime-status")).toHaveText("Run complete", { timeout: 25000 });
  await expect(page.locator("#output-log")).toContainText("Created");
  await expect(page.locator("#preview-stage .preview-node")).toHaveCount(3);
  await expect(page.locator("#preview-stage")).toContainText("Fairwell Luau is running");
  expect(pageErrors).toEqual([]);
});

test("syntax errors are reported and the run control recovers", async ({ page }) => {
  await page.goto("/");
  await page.locator("#source-editor").fill("local ==");
  await page.locator("#run-script").click();

  await expect(page.locator("#runtime-status")).toHaveText("Runtime error", { timeout: 25000 });
  await expect(page.locator("#output-log")).toContainText("[error]");
  await expect(page.locator("#run-script")).toBeEnabled();
});

test("disabled ScreenGui instances are not rendered in the preview", async ({ page }) => {
  await page.goto("/");
  await page.locator("#source-editor").fill(`
local gui = Instance.new("ScreenGui")
gui.Enabled = false
gui.Parent = game:GetService("Players").LocalPlayer.PlayerGui

local frame = Instance.new("Frame")
frame.Size = UDim2.fromOffset(200, 100)
frame.Parent = gui
`);
  await page.locator("#run-script").click();

  await expect(page.locator("#runtime-status")).toHaveText("Run complete", { timeout: 25000 });
  await expect(page.locator("#preview-stage .preview-node")).toHaveCount(0);
  await expect(page.locator("#preview-stage")).toContainText("No supported GUI objects");
});
