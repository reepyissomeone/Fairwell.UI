local Players = game:GetService("Players")
local player = Players.LocalPlayer

local screen = Instance.new("ScreenGui")
screen.Name = "FairwellDemo"
screen.Parent = player.PlayerGui

local panel = Instance.new("Frame")
panel.Name = "Panel"
panel.Size = UDim2.new(0, 320, 0, 180)
panel.Position = UDim2.new(0.5, -160, 0.5, -90)
panel.Parent = screen

local layout = Instance.new("UIListLayout")
layout.Padding = UDim.new(0, 8)
layout.HorizontalAlignment = Enum.HorizontalAlignment.Center
layout.Parent = panel

local title = Instance.new("TextLabel")
title.Name = "Title"
title.Text = "Fairwell Luau is running"
title.Size = UDim2.new(1, 0, 0, 40)
title.Parent = panel

print("Created", screen.Name, "with", #panel:GetChildren(), "child")
return player.Name, panel.Name
