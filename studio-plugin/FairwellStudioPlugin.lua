-- Fairwell Studio Bridge
-- Install this file as a local Roblox Studio plugin.
-- It imports source from Fairwell.UI into a LocalScript under StarterPlayerScripts.

local toolbar = plugin:CreateToolbar("Fairwell")
local toggleButton = toolbar:CreateButton(
    "Fairwell Studio",
    "Open the Fairwell Luau importer",
    ""
)
toggleButton.ClickableWhenViewportHidden = true

local widgetInfo = DockWidgetPluginGuiInfo.new(
    Enum.InitialDockState.Float,
    false,
    false,
    560,
    620,
    380,
    420
)
local widget = plugin:CreateDockWidgetPluginGuiAsync("FairwellStudioBridge", widgetInfo)
widget.Title = "Fairwell Studio Bridge"

local root = Instance.new("Frame")
root.Name = "Root"
root.Size = UDim2.fromScale(1, 1)
root.BackgroundColor3 = Color3.fromRGB(7, 13, 34)
root.BorderSizePixel = 0
root.Parent = widget

local padding = Instance.new("UIPadding")
padding.PaddingTop = UDim.new(0, 14)
padding.PaddingBottom = UDim.new(0, 14)
padding.PaddingLeft = UDim.new(0, 14)
padding.PaddingRight = UDim.new(0, 14)
padding.Parent = root

local layout = Instance.new("UIListLayout")
layout.Padding = UDim.new(0, 10)
layout.SortOrder = Enum.SortOrder.LayoutOrder
layout.Parent = root

local function makeLabel(text, height, color, fontSize)
    local label = Instance.new("TextLabel")
    label.BackgroundTransparency = 1
    label.Size = UDim2.new(1, 0, 0, height)
    label.Font = Enum.Font.Gotham
    label.Text = text
    label.TextColor3 = color or Color3.fromRGB(218, 233, 255)
    label.TextSize = fontSize or 14
    label.TextXAlignment = Enum.TextXAlignment.Left
    label.TextYAlignment = Enum.TextYAlignment.Center
    label.TextWrapped = true
    label.LayoutOrder = #root:GetChildren() + 1
    label.Parent = root
    return label
end

local heading = makeLabel("FAIRWELL  /  STUDIO BRIDGE", 28, Color3.fromRGB(111, 190, 255), 17)
heading.LayoutOrder = 1
heading.Font = Enum.Font.GothamBold

local intro = makeLabel(
    "Paste Luau copied from Fairwell.UI. Install places it in StarterPlayer > StarterPlayerScripts as a LocalScript. Press Play to test it.",
    48
)
intro.LayoutOrder = 2

local sourceBox = Instance.new("TextBox")
sourceBox.Name = "LuauSource"
sourceBox.Size = UDim2.new(1, 0, 1, -230)
sourceBox.BackgroundColor3 = Color3.fromRGB(12, 23, 49)
sourceBox.BorderColor3 = Color3.fromRGB(39, 130, 205)
sourceBox.ClearTextOnFocus = false
sourceBox.MultiLine = true
sourceBox.Text = ""
sourceBox.PlaceholderText = "Paste your Fairwell Luau script here..."
sourceBox.TextColor3 = Color3.fromRGB(225, 239, 255)
sourceBox.PlaceholderColor3 = Color3.fromRGB(120, 143, 174)
sourceBox.TextSize = 14
sourceBox.Font = Enum.Font.Code
sourceBox.TextXAlignment = Enum.TextXAlignment.Left
sourceBox.TextYAlignment = Enum.TextYAlignment.Top
sourceBox.TextWrapped = false
sourceBox.LayoutOrder = 3
sourceBox.Parent = root

local installButton = Instance.new("TextButton")
installButton.Name = "InstallScript"
installButton.Size = UDim2.new(1, 0, 0, 38)
installButton.BackgroundColor3 = Color3.fromRGB(18, 105, 174)
installButton.BorderSizePixel = 0
installButton.Font = Enum.Font.GothamBold
installButton.Text = "Install / Update LocalScript"
installButton.TextColor3 = Color3.new(1, 1, 1)
installButton.TextSize = 14
installButton.LayoutOrder = 4
installButton.Parent = root

local status = makeLabel("Ready. This writes only to the open Studio place.", 38, Color3.fromRGB(155, 184, 216), 12)
status.LayoutOrder = 5

local function setStatus(message, isError)
    status.Text = message
    status.TextColor3 = isError
        and Color3.fromRGB(255, 142, 142)
        or Color3.fromRGB(155, 215, 180)
end

local function getTargetContainer()
    local starterPlayer = game:GetService("StarterPlayer")
    local container = starterPlayer:FindFirstChild("StarterPlayerScripts")
    if not container then
        error("StarterPlayerScripts is missing under StarterPlayer. Add the default container in Explorer and try again.")
    end
    return container
end

installButton.Activated:Connect(function()
    local source = sourceBox.Text
    if source:match("^%s*$") then
        setStatus("Paste a Luau script before installing.", true)
        return
    end

    local containerOk, container = pcall(getTargetContainer)
    if not containerOk then
        setStatus(tostring(container), true)
        return
    end
    local target = container:FindFirstChild("FairwellClient")
    local created = false
    if target and not target:IsA("LocalScript") then
        setStatus("A non-LocalScript named FairwellClient already exists. Rename it first.", true)
        return
    end
    if not target then
        target = Instance.new("LocalScript")
        target.Name = "FairwellClient"
        target.Parent = container
        created = true
    end

    local scriptEditorService = game:GetService("ScriptEditorService")
    local ok, problem = pcall(function()
        scriptEditorService:UpdateSourceAsync(target, function()
            return source
        end)
    end)

    if not ok then
        if created then target:Destroy() end
        setStatus("Studio could not write the script source: " .. tostring(problem), true)
        return
    end

    target.Disabled = false
    pcall(function()
        scriptEditorService:OpenScriptDocumentAsync(target)
    end)
    setStatus("Installed " .. target:GetFullName() .. ". Press Play to test.", false)
end)

toggleButton.Click:Connect(function()
    widget.Enabled = not widget.Enabled
end)

widget:BindToClose(function()
    widget.Enabled = false
end)
