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
  await page.locator("#ui-mode-tab").click();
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
  await page.locator("#ui-mode-tab").click();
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
  await page.locator("#ui-mode-tab").click();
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
  await page.locator("#ui-mode-tab").click();
  const labels = page.locator("#preview-stage .preview-node");
  await expect(labels).toHaveCount(2);
  await expect(labels.nth(0)).toContainText("Lower layer");
  await expect(labels.nth(1)).toContainText("Higher layer");
});

test("UIGridLayout positions and sizes children in fixed cells", async ({ page }) => {
  await page.goto("/");
  await page.locator("#source-editor").fill(`
local gui = Instance.new("ScreenGui")
gui.Parent = game:GetService("Players").LocalPlayer.PlayerGui
local panel = Instance.new("Frame")
panel.Size = UDim2.fromOffset(220, 140)
panel.Parent = gui
local grid = Instance.new("UIGridLayout")
grid.CellSize = UDim2.fromOffset(100, 50)
grid.CellPadding = UDim2.fromOffset(10, 10)
grid.SortOrder = Enum.SortOrder.LayoutOrder
grid.Parent = panel
for i = 1, 3 do
  local item = Instance.new("Frame")
  item.Name = "Item" .. i
  item.LayoutOrder = i
  item.Size = UDim2.fromOffset(20, 20)
  item.Parent = panel
end
`);
  await page.locator("#run-script").click();
  await expect(page.locator("#runtime-status")).toHaveText("Run complete", { timeout: 25000 });
  await page.locator("#ui-mode-tab").click();
  const items = page.locator('#preview-stage .preview-node[data-class-name="Frame"] .preview-node');
  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toHaveCSS("width", "100px");
  await expect(items.nth(0)).toHaveCSS("height", "50px");
  await expect(items.nth(1)).toHaveCSS("left", "110px");
  await expect(items.nth(2)).toHaveCSS("top", "60px");
});

test("UIAspectRatioConstraint preserves the requested width-to-height ratio", async ({ page }) => {
  await page.goto("/");
  await page.locator("#source-editor").fill(`
local gui = Instance.new("ScreenGui")
gui.Parent = game:GetService("Players").LocalPlayer.PlayerGui

local fit = Instance.new("Frame")
fit.Name = "FitWithinMaxSize"
fit.Size = UDim2.fromOffset(200, 200)
fit.Parent = gui
local fitConstraint = Instance.new("UIAspectRatioConstraint")
fitConstraint.AspectRatio = 2
fitConstraint.Parent = fit

local container = Instance.new("Frame")
container.Size = UDim2.fromOffset(300, 200)
container.Parent = gui
local scaled = Instance.new("Frame")
scaled.Name = "ScaleWithParentSize"
scaled.Size = UDim2.fromOffset(100, 100)
scaled.Parent = container
local scaleConstraint = Instance.new("UIAspectRatioConstraint")
scaleConstraint.AspectRatio = 2
scaleConstraint.AspectType = Enum.AspectType.ScaleWithParentSize
scaleConstraint.Parent = scaled
`);
  await page.locator("#run-script").click();
  await expect(page.locator("#runtime-status")).toHaveText("Run complete", { timeout: 25000 });
  await page.locator("#ui-mode-tab").click();
  const frames = page.locator('#preview-stage .preview-node[data-class-name="Frame"]');
  await expect(frames).toHaveCount(3);
  await expect(frames.nth(0)).toHaveCSS("width", "200px");
  await expect(frames.nth(0)).toHaveCSS("height", "100px");
  const scaled = frames.nth(2);
  await expect(scaled).toHaveCSS("width", "300px");
  await expect(scaled).toHaveCSS("height", "150px");
});


test("TextLabel wrapping and alignment map to browser text layout", async ({ page }) => {
  await page.goto("/");
  await page.locator("#source-editor").fill(`
local gui = Instance.new("ScreenGui")
gui.Parent = game:GetService("Players").LocalPlayer.PlayerGui
local label = Instance.new("TextLabel")
label.Name = "WrappedCentered"
label.Size = UDim2.fromOffset(180, 80)
label.Text = "A long preview label that should wrap onto multiple lines."
label.TextWrapped = true
label.TextXAlignment = Enum.TextXAlignment.Center
label.TextYAlignment = Enum.TextYAlignment.Top
label.Parent = gui
`);
  await page.locator("#run-script").click();
  await expect(page.locator("#runtime-status")).toHaveText("Run complete", { timeout: 25000 });
  await page.locator("#ui-mode-tab").click();
  const label = page.locator('#preview-stage .preview-node[data-class-name="TextLabel"]');
  await expect(label).toHaveCount(1);
  await expect(label).toHaveCSS("white-space", "pre-wrap");
  await expect(label).toHaveCSS("overflow-wrap", "anywhere");
  await expect(label).toHaveCSS("justify-content", "center");
  await expect(label).toHaveCSS("align-items", "flex-start");
});


test("ScrollingFrame exposes native scrolling for its configured canvas", async ({ page }) => {
  await page.goto("/");
  await page.locator("#source-editor").fill(`
local gui = Instance.new("ScreenGui")
gui.Parent = game:GetService("Players").LocalPlayer.PlayerGui
local scroll = Instance.new("ScrollingFrame")
scroll.Name = "InventoryScroll"
scroll.Size = UDim2.fromOffset(180, 120)
scroll.CanvasSize = UDim2.fromOffset(360, 420)
scroll.ScrollingDirection = Enum.ScrollingDirection.Y
scroll.Parent = gui
local item = Instance.new("Frame")
item.Name = "LastItem"
item.Position = UDim2.fromOffset(10, 350)
item.Size = UDim2.fromOffset(120, 40)
item.Parent = scroll
`);
  await page.locator("#run-script").click();
  await expect(page.locator("#runtime-status")).toHaveText("Run complete", { timeout: 25000 });
  await page.locator("#ui-mode-tab").click();
  const scroll = page.locator('#preview-stage .preview-node[data-class-name="ScrollingFrame"]');
  await expect(scroll).toHaveCount(1);
  await expect(scroll).toHaveCSS("overflow-y", "auto");
  const dimensions = await scroll.evaluate(element => ({
    scrollHeight: element.scrollHeight,
    clientHeight: element.clientHeight,
    scrollWidth: element.scrollWidth,
    clientWidth: element.clientWidth
  }));
  expect(dimensions.scrollHeight).toBeGreaterThan(dimensions.clientHeight);
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth + 1);
  await scroll.evaluate(element => { element.scrollTop = 200; });
  await expect.poll(() => scroll.evaluate(element => element.scrollTop)).toBe(200);
});


test("UISizeConstraint clamps GUI dimensions to minimum and maximum sizes", async ({ page }) => {
  await page.goto("/");
  await page.locator("#source-editor").fill(`
local gui = Instance.new("ScreenGui")
gui.Parent = game:GetService("Players").LocalPlayer.PlayerGui
local limited = Instance.new("Frame")
limited.Name = "LimitedFrame"
limited.Size = UDim2.fromOffset(500, 30)
limited.Parent = gui
local constraint = Instance.new("UISizeConstraint")
constraint.MinSize = Vector2.new(120, 60)
constraint.MaxSize = Vector2.new(240, 180)
constraint.Parent = limited
local minimum = Instance.new("Frame")
minimum.Name = "MinimumFrame"
minimum.Size = UDim2.fromOffset(20, 10)
minimum.Position = UDim2.fromOffset(260, 0)
minimum.Parent = gui
local minimumConstraint = Instance.new("UISizeConstraint")
minimumConstraint.MinSize = Vector2.new(80, 50)
minimumConstraint.Parent = minimum
`);
  await page.locator("#run-script").click();
  await expect(page.locator("#runtime-status")).toHaveText("Run complete", { timeout: 25000 });
  await page.locator("#ui-mode-tab").click();
  const frames = page.locator('#preview-stage .preview-node[data-class-name="Frame"]');
  await expect(frames).toHaveCount(2);
  await expect(frames.nth(0)).toHaveCSS("width", "240px");
  await expect(frames.nth(0)).toHaveCSS("height", "60px");
  await expect(frames.nth(1)).toHaveCSS("width", "80px");
  await expect(frames.nth(1)).toHaveCSS("height", "50px");
});


test("mobile workspace switches between full-height Code, Preview, and Output panels", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const codeTab = page.getByRole("tab", { name: "Code" });
  const previewTab = page.getByRole("tab", { name: "Preview" });
  const outputTab = page.getByRole("tab", { name: "Output" });
  const editorPanel = page.locator("#editor-panel");
  const previewPanel = page.locator("#preview-panel");
  const outputPanel = page.locator("#output-panel");

  await expect(codeTab).toHaveAttribute("aria-selected", "true");
  await expect(editorPanel).toBeVisible();
  await expect(previewPanel).toBeHidden();
  await expect(outputPanel).toBeHidden();
  await expect(codeTab).toHaveCSS("min-height", "44px");
  await expect(page.locator("#source-editor")).toHaveCSS("font-size", "16px");
  await expect(page.locator("#open-file")).toHaveCSS("height", "44px");
  await expect(page.locator("#run-script")).toHaveCSS("height", "44px");

  await page.locator("#run-script").click();
  await expect(page.locator("#runtime-status")).toHaveText("Run complete", { timeout: 25000 });
  await previewTab.click();
  await page.locator("#ui-mode-tab").click();
  await expect(previewTab).toHaveAttribute("aria-selected", "true");
  await expect(previewPanel).toBeVisible();
  await expect(editorPanel).toBeHidden();
  await expect(page.locator("#preview-stage .preview-node")).toHaveCount(3);
  await expect(page.locator("#preview-stage")).toContainText("Fairwell Luau is running");

  await outputTab.click();
  await expect(outputTab).toHaveAttribute("aria-selected", "true");
  await expect(outputPanel).toBeVisible();
  await expect(outputPanel).toContainText("Created");
  await expect(previewPanel).toBeHidden();

  const dimensions = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth,
    workspaceHeight: document.querySelector(".workspace").getBoundingClientRect().height,
    viewportHeight: window.innerHeight
  }));
  expect(dimensions.documentWidth).toBeLessThanOrEqual(dimensions.viewportWidth);
  expect(dimensions.workspaceHeight).toBeGreaterThan(500);
  expect(dimensions.workspaceHeight).toBeLessThan(dimensions.viewportHeight);
});


test("mobile editor insertion tools and hardware Tab key insert code at the caret", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const editor = page.locator("#source-editor");
  await editor.fill("if ready then");
  await editor.focus();
  await editor.evaluate(element => element.setSelectionRange(element.value.length, element.value.length));
  await editor.press("Enter");
  await expect(editor).toHaveValue("if ready then\n    ");

  await editor.press("Tab");
  await expect(editor).toHaveValue("if ready then\n        ");
  await page.getByRole("button", { name: "Insert parentheses" }).click();
  await expect(editor).toHaveValue("if ready then\n        ()");
  await expect.poll(() => editor.evaluate(element => element.selectionStart)).toBe(23);
});


test("mobile install metadata and service worker support a standalone app shell", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const manifest = await page.evaluate(async () => {
    const response = await fetch("./manifest.webmanifest");
    return response.json();
  });
  expect(manifest.display).toBe("standalone");
  expect(manifest.orientation).toBe("any");
  expect(manifest.start_url).toBe("./");

  await page.waitForFunction(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    return Boolean(registration?.active);
  }, null, { timeout: 10000 });
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 10000 });
  const worker = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    return registration?.active?.scriptURL ?? "";
  });
  expect(worker).toContain("/sw.js");

  await page.context().setOffline(true);
  await page.goto("/");
  await expect(page).toHaveTitle(/Fairwell Luau Studio/);
  await page.context().setOffline(false);
});


test("mobile workspace tabs respond to touch input", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  const page = await context.newPage();
  await page.goto("/");
  const previewTab = page.locator('[data-workspace-panel="preview"]');
  await previewTab.tap();
  await expect(page.locator("#preview-panel")).toBeVisible();
  await previewTab.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator('[data-workspace-panel="output"]')).toHaveAttribute("aria-selected", "true");
  await page.locator('[data-workspace-panel="output"]').tap();
  await expect(page.locator("#output-panel")).toBeVisible();
  await context.close();
});


test("short landscape phones retain the mobile panel layout without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/");
  await expect(page.locator(".mobile-workspace-tabs")).toBeVisible();
  await expect(page.locator("#editor-panel")).toBeVisible();
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(844);
});


test("mobile Luau runtime reports touch-first UserInputService capabilities", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  const page = await context.newPage();
  await page.goto("/");
  await page.locator("#source-editor").fill(`
local input = game:GetService("UserInputService")
print("Device input", input.TouchEnabled, input.KeyboardEnabled, input.MouseEnabled)
`);
  await page.locator("#run-script").click();
  await expect(page.locator("#runtime-status")).toHaveText("Run complete", { timeout: 25000 });
  await expect(page.locator("#output-log")).toContainText("Device input\ttrue\tfalse\tfalse");
  await context.close();
});


test("mobile open and save controls preserve Luau filenames", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const chooserPromise = page.waitForEvent("filechooser");
  await page.locator("#open-file").click();
  const chooser = await chooserPromise;
  await chooser.setFiles({
    name: "phone-test.luau",
    mimeType: "text/plain",
    buffer: Buffer.from('print("mobile file")', "utf8")
  });
  await expect(page.locator("#script-filename")).toHaveText("phone-test.luau");
  await expect(page.locator("#source-editor")).toHaveValue('print("mobile file")');

  const downloadPromise = page.waitForEvent("download");
  await page.locator("#save-file").click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("phone-test.luau");
});


test("compact 320px phones keep the mobile editor inside the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/");
  await expect(page.locator(".mobile-workspace-tabs")).toBeVisible();
  await expect(page.locator("#editor-panel")).toBeVisible();
  const dimensions = await page.evaluate(() => ({
    pageWidth: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth,
    headerWidth: document.querySelector(".topbar").scrollWidth,
    headerClientWidth: document.querySelector(".topbar").clientWidth
  }));
  expect(dimensions.pageWidth).toBeLessThanOrEqual(320);
  expect(dimensions.headerWidth).toBeLessThanOrEqual(dimensions.headerClientWidth);
});


test("editor line numbers follow edits and keep scroll position aligned", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const editor = page.locator("#source-editor");
  const gutter = page.locator("#line-numbers");
  const source = Array.from({ length: 80 }, (_, index) => `print("line ${index + 1}")`).join("\n");
  await editor.fill(source);
  await expect.poll(() => gutter.evaluate(element => element.textContent)).toBe(Array.from({ length: 80 }, (_, index) => index + 1).join("\n"));
  await editor.evaluate(element => {
    element.scrollTop = element.scrollHeight;
    element.dispatchEvent(new Event("scroll"));
  });
  await expect.poll(() => gutter.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
});


test("Luau editor outdents block closers and supports Shift+Tab", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const editor = page.locator("#source-editor");
  await editor.fill("if ready then\n    end");
  await editor.evaluate(element => element.setSelectionRange(element.value.length, element.value.length));
  await editor.press("Enter");
  await expect(editor).toHaveValue("if ready then\n    end\n");

  await editor.fill("    print('inside')");
  await editor.evaluate(element => element.setSelectionRange(element.value.length, element.value.length));
  await editor.press("Shift+Tab");
  await expect(editor).toHaveValue("print('inside')");
});


test("starter example creates a 3D world snapshot and keeps the GUI preview separate", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await page.locator("#run-script").click();
  await expect(page.locator("#runtime-status")).toHaveText("Run complete", { timeout: 25000 });
  await expect(page.locator("#world-count")).toHaveText("4 world parts");
  await expect(page.locator("#world-stage")).toBeVisible();
  await expect(page.locator("#world-canvas")).toBeVisible();
  const physicsToggle = page.locator("#physics-toggle");
  await expect(physicsToggle).toBeEnabled();
  await physicsToggle.click();
  await expect(physicsToggle).toHaveText("Resume physics");
  await expect(physicsToggle).toHaveAttribute("aria-pressed", "true");
  await physicsToggle.click();
  await expect(physicsToggle).toHaveText("Pause physics");
  await page.locator("#ui-mode-tab").click();
  await expect(page.locator("#preview-stage")).toBeVisible();
  await expect(page.locator("#preview-stage")).toContainText("Fairwell Luau is running");
  await page.locator("#world-mode-tab").click();
  await expect(page.locator("#world-stage")).toBeVisible();
});


test("each Play run replaces the prior Workspace snapshot", async ({ page }) => {
  await page.goto("/");
  await page.locator("#run-script").click();
  await expect(page.locator("#runtime-status")).toHaveText("Run complete", { timeout: 25000 });
  await expect(page.locator("#world-count")).toHaveText("4 world parts");

  await page.locator("#source-editor").fill(`
local folder = Instance.new("Folder")
folder.Name = "NestedProps"
folder.Parent = workspace
local part = Instance.new("Part")
part.Name = "OnlyPart"
part.Position = Vector3.new(10, 2, -5)
part.Anchored = true
part.Parent = folder
`);
  await page.locator("#run-script").click();
  await expect(page.locator("#runtime-status")).toHaveText("Run complete", { timeout: 25000 });
  await expect(page.locator("#world-count")).toHaveText("1 world parts");
});
