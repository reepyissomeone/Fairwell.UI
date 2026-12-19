--!strict
-- Fairwell.UI runtime for Roblox experiences.
-- Place this ModuleScript in ReplicatedStorage as "FairwellUI".
-- Supported Roblox APIs only; no client injection or external loader.

local Players = game:GetService("Players")

local Fairwell = {}
Fairwell.__index = Fairwell

local DEFAULT_THEME = {
    Background = Color3.fromRGB(7, 13, 34),
    Surface = Color3.fromRGB(12, 23, 49),
    Outline = Color3.fromRGB(39, 130, 205),
    Text = Color3.fromRGB(225, 239, 255),
    MutedText = Color3.fromRGB(155, 184, 216),
    Accent = Color3.fromRGB(18, 105, 174),
}

local FRAME_PROPERTIES = {
    "Name", "Size", "Position", "AnchorPoint", "BackgroundColor3",
    "BackgroundTransparency", "BorderSizePixel", "Visible", "ZIndex",
    "AutomaticSize", "ClipsDescendants", "Rotation",
}
local TEXT_PROPERTIES = {
    "Name", "Size", "Position", "AnchorPoint", "BackgroundColor3",
    "BackgroundTransparency", "BorderSizePixel", "Visible", "ZIndex",
    "Text", "TextColor3", "TextSize", "Font", "TextXAlignment",
    "TextYAlignment", "TextWrapped", "TextScaled", "RichText",
    "AutomaticSize", "Rotation",
}
local BUTTON_PROPERTIES = {
    "Name", "Size", "Position", "AnchorPoint", "BackgroundColor3",
    "BackgroundTransparency", "BorderSizePixel", "Visible", "ZIndex",
    "Text", "TextColor3", "TextSize", "Font", "TextWrapped",
    "TextScaled", "AutoButtonColor", "Selectable", "Rotation",
}

local function applyProperties(instance, properties, allowed)
    for _, key in ipairs(allowed) do
        local value = properties[key]
        if value ~= nil then
            instance[key] = value
        end
    end
end

local function resolveParent(self, parent)
    if parent ~= nil then
        assert(typeof(parent) == "Instance", "Parent must be a Roblox Instance")
        return parent
    end
    return self.Screen
end

function Fairwell.new(options)
    options = options or {}
    local player = options.Player or Players.LocalPlayer
    assert(player, "Fairwell.new must run on the client or receive options.Player")

    local playerGui = options.Parent or player:WaitForChild("PlayerGui")
    assert(typeof(playerGui) == "Instance", "Parent must be a Roblox Instance")

    local screen = Instance.new("ScreenGui")
    screen.Name = options.Name or "FairwellUI"
    screen.ResetOnSpawn = options.ResetOnSpawn == true
    screen.IgnoreGuiInset = options.IgnoreGuiInset == true
    screen.DisplayOrder = options.DisplayOrder or 20
    screen.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
    screen.Parent = playerGui

    local theme = table.clone(DEFAULT_THEME)
    if options.Theme then
        for key, value in pairs(options.Theme) do
            theme[key] = value
        end
    end

    return setmetatable({
        Screen = screen,
        Theme = theme,
        _destroyed = false,
    }, Fairwell)
end

function Fairwell:Frame(properties)
    assert(not self._destroyed, "Fairwell UI has been destroyed")
    properties = properties or {}
    local frame = Instance.new("Frame")
    frame.Name = properties.Name or "Frame"
    frame.Size = properties.Size or UDim2.fromOffset(240, 120)
    frame.BackgroundColor3 = properties.BackgroundColor3 or self.Theme.Surface
    frame.BorderSizePixel = properties.BorderSizePixel or 0
    applyProperties(frame, properties, FRAME_PROPERTIES)
    frame.Parent = resolveParent(self, properties.Parent)
    return frame
end

function Fairwell:Text(properties)
    assert(not self._destroyed, "Fairwell UI has been destroyed")
    properties = properties or {}
    local label = Instance.new("TextLabel")
    label.Name = properties.Name or "Text"
    label.Size = properties.Size or UDim2.new(1, 0, 0, 32)
    label.BackgroundTransparency = properties.BackgroundTransparency == nil and 1 or properties.BackgroundTransparency
    label.BorderSizePixel = 0
    label.Text = properties.Text or "Text"
    label.TextColor3 = properties.TextColor3 or self.Theme.Text
    label.TextSize = properties.TextSize or 16
    label.Font = properties.Font or Enum.Font.Gotham
    label.TextXAlignment = properties.TextXAlignment or Enum.TextXAlignment.Left
    applyProperties(label, properties, TEXT_PROPERTIES)
    label.Parent = resolveParent(self, properties.Parent)
    return label
end

function Fairwell:Button(properties)
    assert(not self._destroyed, "Fairwell UI has been destroyed")
    properties = properties or {}
    local button = Instance.new("TextButton")
    button.Name = properties.Name or "Button"
    button.Size = properties.Size or UDim2.fromOffset(160, 40)
    button.BackgroundColor3 = properties.BackgroundColor3 or self.Theme.Accent
    button.BorderSizePixel = 0
    button.Text = properties.Text or "Button"
    button.TextColor3 = properties.TextColor3 or self.Theme.Text
    button.TextSize = properties.TextSize or 15
    button.Font = properties.Font or Enum.Font.GothamSemibold
    button.AutoButtonColor = properties.AutoButtonColor ~= false
    applyProperties(button, properties, BUTTON_PROPERTIES)
    button.Parent = resolveParent(self, properties.Parent)

    if properties.OnActivated then
        assert(type(properties.OnActivated) == "function", "OnActivated must be a function")
        button.Activated:Connect(properties.OnActivated)
    end
    return button
end

function Fairwell:Destroy()
    if self._destroyed then
        return
    end
    self._destroyed = true
    if self.Screen then
        self.Screen:Destroy()
        self.Screen = nil
    end
end

function Fairwell:GetTheme()
    return table.clone(self.Theme)
end

function Fairwell:SetTheme(nextTheme)
    assert(not self._destroyed, "Fairwell UI has been destroyed")
    assert(type(nextTheme) == "table", "Theme must be a table")
    for key, value in pairs(nextTheme) do
        self.Theme[key] = value
    end
end

return Fairwell
