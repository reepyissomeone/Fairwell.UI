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

test("UICorner and UIStroke render as rounded outlined GUI nodes", async ({ page }) => {
  await page.goto("/");
  await page.locator("#source-editor").fill(`
local gui = Instance.new("ScreenGui")
gui.Parent = game:GetService("Players").LocalPlayer.PlayerGui
local panel = Instance.new("Frame")
panel.Name = "DecoratedPanel"
panel.Size = UDim2.fromOffset(240, 120)
panel.BackgroundColor3 = Color3.fromRGB(10, 20, 40)
panel.Parent = gui
local corner = Instance.new("UICorner")
corner.CornerRadius = UDim.new(0, 12)
corner.Parent = panel
local stroke = Instance.new("UIStroke")
stroke.Color = Color3.fromRGB(40, 150, 255)
stroke.Thickness = 3
stroke.Transparency = 0.25
stroke.Parent = panel
`);
  await page.locator("#run-script").click();
  await expect(page.locator("#runtime-status")).toHaveText("Run complete", { timeout: 25000 });
  const panel = page.locator('#preview-stage .preview-node[data-class-name="Frame"]');
  await expect(panel).toHaveCount(1);
  await expect(panel).toHaveCSS("border-radius", "12px");
  await expect(panel).toHaveCSS("outline-width", "3px");
  await expect(panel).toHaveCSS("outline-style", "solid");
});

test("ScreenGui roots render in ascending DisplayOrder", async ({ page }) => {
  await page.goto("/");
  await page.locator("#source-editor").fill(`
local playerGui = game:GetService("Players").LocalPlayer.PlayerGui
local high = Instance.new("ScreenGui")
high.DisplayOrder = 10
high.Parent = playerGui
local highLabel = Instance.new("TextLabel")
highLabel.Text = "Higher layer"
highLabel.Parent = high
local low = Instance.new("ScreenGui")
low.DisplayOrder = 1
low.Parent = playerGui
local lowLabel = Instance.new("TextLabel")
lowLabel.Text = "Lower layer"
lowLabel.Parent = low
`);
  await page.locator("#run-script").click();
  await expect(page.locator("#runtime-status")).toHaveText("Run complete", { timeout: 25000 });
  const labels = page.locator("#preview-stage .preview-node");
  await expect(labels).toHaveCount(2);
  await expect(labels.nth(0)).toContainText("Lower layer");
  await expect(labels.nth(1)).toContainText("Higher layer");
});
