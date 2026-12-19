-- Fairwell.UI mobile-ready Roblox example
-- Requires ReplicatedStorage.FairwellUI (the FairwellUI ModuleScript).

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Fairwell = require(ReplicatedStorage:WaitForChild("FairwellUI"))

local ui = Fairwell.new({
    Name = "FairwellDemo",
    DisplayOrder = 25,
})

local panel = ui:Frame({
    Name = "MainPanel",
    Size = UDim2.new(0.86, 0, 0, 220),
    Position = UDim2.fromScale(0.5, 0.5),
    AnchorPoint = Vector2.new(0.5, 0.5),
    ClipsDescendants = true,
})

local padding = Instance.new("UIPadding")
padding.PaddingTop = UDim.new(0, 16)
padding.PaddingBottom = UDim.new(0, 16)
padding.PaddingLeft = UDim.new(0, 16)
padding.PaddingRight = UDim.new(0, 16)
padding.Parent = panel

local title = ui:Text({
    Parent = panel,
    Name = "Title",
    Text = "FAIRWELL",
    Size = UDim2.new(1, 0, 0, 36),
    TextSize = 22,
    Font = Enum.Font.GothamBold,
})

local description = ui:Text({
    Parent = panel,
    Name = "Description",
    Text = "Running inside the Roblox experience.",
    Position = UDim2.fromOffset(0, 42),
    Size = UDim2.new(1, 0, 0, 30),
    TextColor3 = ui.Theme.MutedText,
    TextWrapped = true,
})

local button = ui:Button({
    Parent = panel,
    Name = "Action",
    Text = "Tap me",
    Position = UDim2.fromOffset(0, 92),
    Size = UDim2.new(1, 0, 0, 44),
    OnActivated = function()
        description.Text = "Touch input works. Fairwell is live."
    end,
})

print("Fairwell.UI loaded", ui.Screen:GetFullName())
