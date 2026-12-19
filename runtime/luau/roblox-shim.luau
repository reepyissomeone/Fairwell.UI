local hostTouchEnabled, hostKeyboardEnabled, hostMouseEnabled = ...

-- Fairwell's deliberately small, deterministic Roblox compatibility surface.
-- This is a local preview/test model, not the Roblox engine.

local Signal = {}
function Signal.new()
    local listeners = {}
    local signal = {}
    function signal:Connect(callback)
        assert(type(callback) == "function", "Connect expects a function")
        local connection = { Connected = true }
        function connection:Disconnect()
            self.Connected = false
        end
        table.insert(listeners, { callback = callback, connection = connection })
        return connection
    end
    function signal:Once(callback)
        local connection
        connection = self:Connect(function(...)
            connection:Disconnect()
            callback(...)
        end)
        return connection
    end
    function signal:Fire(...)
        for _, entry in ipairs(listeners) do
            if entry.connection.Connected then
                entry.callback(...)
            end
        end
    end
    return signal
end

local classParents = {
    Folder = "Instance", Players = "Instance", Workspace = "Instance", RunService = "Instance",
    UserInputService = "Instance", TweenService = "Instance", ReplicatedStorage = "Instance",
    Lighting = "Instance", SoundService = "Instance", CollectionService = "Instance",
    HttpService = "Instance", StarterGui = "Instance", StarterPlayer = "Instance",
    GuiService = "Instance", ProximityPromptService = "Instance", Tween = "Instance",
    Model = "PVInstance", PVInstance = "Instance",
    BasePart = "PVInstance", Part = "BasePart", MeshPart = "BasePart",
    Camera = "Instance", Player = "Instance",
    GuiBase2d = "Instance", LayerCollector = "GuiBase2d",
    ScreenGui = "LayerCollector", BillboardGui = "LayerCollector",
    SurfaceGui = "LayerCollector", GuiObject = "GuiBase2d",
    GuiButton = "GuiObject", Frame = "GuiObject", ScrollingFrame = "GuiObject",
    TextLabel = "GuiObject", TextButton = "GuiButton", TextBox = "GuiObject",
    ImageLabel = "GuiObject", ImageButton = "GuiButton",
    UIComponent = "Instance", UIListLayout = "UIComponent",
    UIGridLayout = "UIComponent", UIPadding = "UIComponent",
    UICorner = "UIComponent", UIStroke = "UIComponent",
    UIAspectRatioConstraint = "UIComponent", UISizeConstraint = "UIComponent"
}

local methods = {}
local instanceMetatable = {}

local function setParent(instance, parent)
    local oldParent = rawget(instance, "_parent")
    if oldParent == parent then return end
    if parent ~= nil and type(rawget(parent, "_children")) ~= "table" then
        error("Parent must be a Fairwell Instance or nil", 2)
    end
    if oldParent then
        for index, child in ipairs(oldParent._children) do
            if child == instance then table.remove(oldParent._children, index) break end
        end
        oldParent.ChildRemoved:Fire(instance)
    end
    rawset(instance, "_parent", parent)
    if parent then
        table.insert(parent._children, instance)
        parent.ChildAdded:Fire(instance)
    end
    instance.AncestryChanged:Fire(instance, parent)
    instance:GetPropertyChangedSignal("Parent"):Fire()
end

function methods:IsA(className)
    local current = self.ClassName
    while current do
        if current == className then return true end
        current = classParents[current]
    end
    return className == "Instance"
end

function methods:GetChildren()
    local result = {}
    for index, child in ipairs(self._children) do result[index] = child end
    return result
end

function methods:GetDescendants()
    local result = {}
    local function visit(parent)
        for _, child in ipairs(parent._children) do
            table.insert(result, child)
            visit(child)
        end
    end
    visit(self)
    return result
end

function methods:FindFirstChild(name, recursive)
    for _, child in ipairs(self._children) do
        if child.Name == name then return child end
    end
    if recursive then
        for _, child in ipairs(self._children) do
            local found = child:FindFirstChild(name, true)
            if found then return found end
        end
    end
    return nil
end

-- This preview runtime is synchronous: WaitForChild only checks existing children.
function methods:WaitForChild(name)
    return self:FindFirstChild(name)
end

function methods:GetFullName()
    local names = { self.Name }
    local parent = self.Parent
    while parent do
        table.insert(names, 1, parent.Name)
        parent = parent.Parent
    end
    return table.concat(names, ".")
end

function methods:GetPropertyChangedSignal(property)
    if not self._propertySignals[property] then
        self._propertySignals[property] = Signal.new()
    end
    return self._propertySignals[property]
end

function methods:GetAttribute(name)
    return self._attributes[name]
end

function methods:SetAttribute(name, value)
    self._attributes[name] = value
end

function methods:Destroy()
    if self._destroyed then return end
    local children = self:GetChildren()
    for _, child in ipairs(children) do child:Destroy() end
    self.Parent = nil
    self._destroyed = true
end

function methods:Clone()
    local clone = Instance.new(self.ClassName)
    for key, value in pairs(self._props) do clone[key] = value end
    for _, child in ipairs(self._children) do
        local childClone = child:Clone()
        childClone.Parent = clone
    end
    return clone
end

instanceMetatable.__index = function(self, key)
    if methods[key] then return methods[key] end
    if key == "Parent" then return rawget(self, "_parent") end
    if key == "Changed" or key == "AncestryChanged" or key == "ChildAdded" or key == "ChildRemoved" then
        return self._signals[key]
    end
    local signal = self._signals[key]
    if signal then return signal end
    return self._props[key]
end

local function notifyPropertyChanged(instance, property)
    instance.Changed:Fire(property)
    local signal = instance._propertySignals[property]
    if signal then signal:Fire() end
end

instanceMetatable.__newindex = function(self, key, value)
    if string.sub(key, 1, 1) == "_" then rawset(self, key, value) return end
    if key == "Parent" then setParent(self, value) return end
    if self:IsA("BasePart") and key == "CFrame" and type(value) == "table" and rawget(value, "__type") == "CFrame" then
        self._props.CFrame = value
        self._props.Position = value.Position
        notifyPropertyChanged(self, "CFrame")
        notifyPropertyChanged(self, "Position")
        return
    end
    if self:IsA("BasePart") and key == "Position" and type(value) == "table" and rawget(value, "__type") == "Vector3" then
        self._props.Position = value
        self._props.CFrame = CFrame.new(value)
        notifyPropertyChanged(self, "Position")
        notifyPropertyChanged(self, "CFrame")
        return
    end
    self._props[key] = value
    notifyPropertyChanged(self, key)
end

Instance = {}
function Instance.new(className, parent)
    assert(type(className) == "string" and (className == "Instance" or classParents[className]), "Unsupported preview class: " .. tostring(className))
    local instance = setmetatable({
        _props = { Name = className, Archivable = true },
        _children = {},
        _parent = nil,
        _attributes = {},
        _signals = {
            Changed = Signal.new(), AncestryChanged = Signal.new(),
            ChildAdded = Signal.new(), ChildRemoved = Signal.new()
        },
        _propertySignals = {},
        _destroyed = false
    }, instanceMetatable)
    rawset(instance, "ClassName", className)
    if className == "ScreenGui" then
        instance._props.Enabled = true
        instance._props.DisplayOrder = 0
    end
    if className == "GuiObject" or classParents[className] == "GuiObject" or classParents[className] == "GuiButton" then
        instance._props.Visible = true
        instance._props.Active = false
        instance._props.Size = UDim2.new(0, 100, 0, 100)
        instance._props.Position = UDim2.new(0, 0, 0, 0)
        instance._props.AnchorPoint = Vector2.new(0, 0)
    end
    if className == "TextLabel" or className == "TextButton" or className == "TextBox" then
        instance._props.Text = ""
        instance._props.TextSize = 14
        instance._props.TextWrapped = false
        instance._props.TextScaled = false
        instance._props.TextXAlignment = Enum.TextXAlignment.Left
        instance._props.TextYAlignment = Enum.TextYAlignment.Center
        instance._props.RichText = false
        instance._props.TextStrokeTransparency = 1
        instance._props.TextStrokeColor3 = Color3.new(0, 0, 0)
    end
    if className == "ScrollingFrame" then
        instance._props.CanvasSize = UDim2.new(0, 0, 0, 0)
        instance._props.CanvasPosition = Vector2.new(0, 0)
        instance._props.ScrollingDirection = Enum.ScrollingDirection.XY
        instance._props.ScrollingEnabled = true
        instance._props.ScrollBarThickness = 12
    end
    if className == "Part" or className == "MeshPart" then
        instance._props.Size = Vector3.new(4, 1, 2)
        instance._props.Position = Vector3.zero
        instance._props.CFrame = CFrame.new()
        instance._props.Color = Color3.new(0.639, 0.635, 0.647)
        instance._props.Anchored = false
        instance._props.Transparency = 0
        instance._props.Material = Enum.Material.Plastic
        instance._props.CanCollide = true
        instance._props.CanTouch = true
        instance._props.CanQuery = true
        instance._props.CastShadow = true
    end
    if className == "UIGridLayout" then
        instance._props.FillDirection = Enum.FillDirection.Horizontal
        instance._props.FillDirectionMaxCells = 0
        instance._props.StartCorner = Enum.StartCorner.TopLeft
        instance._props.SortOrder = Enum.SortOrder.LayoutOrder
        instance._props.CellSize = UDim2.new(0, 100, 0, 100)
        instance._props.CellPadding = UDim2.new(0, 5, 0, 5)
    elseif className == "UIListLayout" then
        instance._props.FillDirection = Enum.FillDirection.Vertical
        instance._props.HorizontalAlignment = Enum.HorizontalAlignment.Left
        instance._props.VerticalAlignment = Enum.VerticalAlignment.Top
        instance._props.SortOrder = Enum.SortOrder.LayoutOrder
        instance._props.Padding = UDim.new(0, 0)
    elseif className == "UICorner" then
        instance._props.CornerRadius = UDim.new(0, 0)
    elseif className == "UIStroke" then
        instance._props.Color = Color3.new(1, 1, 1)
        instance._props.Thickness = 1
        instance._props.Transparency = 0
    elseif className == "UIAspectRatioConstraint" then
        instance._props.AspectRatio = 1
        instance._props.AspectType = Enum.AspectType.FitWithinMaxSize
        instance._props.DominantAxis = Enum.DominantAxis.Width
    elseif className == "UIPadding" then
        instance._props.PaddingLeft = UDim.new(0, 0)
        instance._props.PaddingRight = UDim.new(0, 0)
        instance._props.PaddingTop = UDim.new(0, 0)
        instance._props.PaddingBottom = UDim.new(0, 0)
    end
    if parent then instance.Parent = parent end
    return instance
end

local function makeType(typeName, fields)
    fields.__type = typeName
    return setmetatable(fields, { __tostring = function() return typeName end })
end

Vector2 = {
    new = function(x, y) return makeType("Vector2", { X = x or 0, Y = y or 0 }) end
}
Vector2.zero = Vector2.new(0, 0)
Vector2.one = Vector2.new(1, 1)
Vector3 = {
    new = function(x, y, z) return makeType("Vector3", { X = x or 0, Y = y or 0, Z = z or 0 }) end
}
Vector3.zero = Vector3.new(0, 0, 0)
UDim = {
    new = function(scale, offset) return makeType("UDim", { Scale = scale or 0, Offset = offset or 0 }) end
}
UDim2 = {
    new = function(xs, xo, ys, yo)
        return makeType("UDim2", { X = UDim.new(xs, xo), Y = UDim.new(ys, yo) })
    end,
    fromScale = function(x, y) return UDim2.new(x, 0, y, 0) end,
    fromOffset = function(x, y) return UDim2.new(0, x, 0, y) end
}
Color3 = {
    new = function(r, g, b) return makeType("Color3", { R = r or 0, G = g or 0, B = b or 0 }) end,
    fromRGB = function(r, g, b) return Color3.new((r or 0) / 255, (g or 0) / 255, (b or 0) / 255) end
}
CFrame = {
    new = function(x, y, z)
        local position = type(x) == "table" and rawget(x, "__type") == "Vector3" and x or Vector3.new(x, y, z)
        return makeType("CFrame", { Position = position })
    end
}
TweenInfo = {
    new = function(time, easingStyle, easingDirection, repeatCount, reverses, delayTime)
        return makeType("TweenInfo", {
            Time = time or 1, EasingStyle = easingStyle, EasingDirection = easingDirection,
            RepeatCount = repeatCount or 0, Reverses = reverses or false, DelayTime = delayTime or 0
        })
    end
}

Enum = {}
local enumDefinitions = {
    UserInputType = { "MouseButton1", "MouseButton2", "Keyboard", "Touch", "Gamepad1" },
    KeyCode = { "Unknown", "E", "F", "Q", "R", "W", "A", "S", "D", "Space", "LeftShift" },
    Material = { "Plastic", "SmoothPlastic", "Wood", "Metal", "Neon", "Air" },
    Font = { "Legacy", "Arial", "Gotham", "GothamBold", "SourceSans", "SourceSansBold" },
    EasingStyle = { "Linear", "Quad", "Cubic", "Sine", "Back", "Bounce" },
    EasingDirection = { "In", "Out", "InOut" },
    ZIndexBehavior = { "Global", "Sibling" },
    FillDirection = { "Horizontal", "Vertical" },
    SortOrder = { "Name", "LayoutOrder" },
    HorizontalAlignment = { "Left", "Center", "Right" },
    VerticalAlignment = { "Top", "Center", "Bottom" },
    StartCorner = { "TopLeft", "TopRight", "BottomLeft", "BottomRight" },
    AspectType = { "FitWithinMaxSize", "ScaleWithParentSize" },
    DominantAxis = { "Width", "Height" },
    TextXAlignment = { "Left", "Right", "Center" },
    TextYAlignment = { "Top", "Center", "Bottom" },
    ScrollingDirection = { "X", "Y", "XY" }
}
local enumValueOverrides = {
    ScrollingDirection = { X = 1, Y = 2, XY = 4 }
}
for enumName, itemNames in pairs(enumDefinitions) do
    local enumType = { Name = enumName }
    for index, itemName in ipairs(itemNames) do
        local value = enumValueOverrides[enumName] and enumValueOverrides[enumName][itemName] or index - 1
        enumType[itemName] = makeType("EnumItem", { Name = itemName, Value = value, EnumType = enumType })
    end
    Enum[enumName] = enumType
end

local serviceNames = {
    Players = true, Workspace = true, RunService = true, UserInputService = true,
    TweenService = true, ReplicatedStorage = true, Lighting = true, SoundService = true,
    CollectionService = true, HttpService = true, StarterGui = true, StarterPlayer = true,
    GuiService = true, ProximityPromptService = true
}
local services = {}
game = { ClassName = "DataModel", Name = "game" }
function game:GetService(serviceName)
    assert(serviceNames[serviceName], "Service is not implemented in Fairwell preview: " .. tostring(serviceName))
    if not services[serviceName] then
        services[serviceName] = Instance.new(serviceName)
    end
    return services[serviceName]
end
function game:FindService(serviceName)
    if not serviceNames[serviceName] then return nil end
    return self:GetService(serviceName)
end

workspace = game:GetService("Workspace")
local players = game:GetService("Players")
players.LocalPlayer = Instance.new("Player")
players.LocalPlayer.Name = "LocalPlayer"
players.LocalPlayer.PlayerGui = Instance.new("Folder")
players.LocalPlayer.PlayerGui.Name = "PlayerGui"
function players:GetPlayers() return { self.LocalPlayer } end
function players:GetPlayerFromCharacter(character)
    if self.LocalPlayer.Character == character then return self.LocalPlayer end
    return nil
end

local runService = game:GetService("RunService")
for _, eventName in ipairs({ "PreRender", "PreSimulation", "PostSimulation", "Heartbeat", "RenderStepped", "Stepped" }) do
    runService[eventName] = Signal.new()
end
local inputService = game:GetService("UserInputService")
inputService.TouchEnabled = hostTouchEnabled == true
inputService.KeyboardEnabled = hostKeyboardEnabled ~= false
inputService.MouseEnabled = hostMouseEnabled ~= false

local tweenService = game:GetService("TweenService")
function tweenService:Create(instance, tweenInfo, properties)
    assert(type(instance) == "table" and type(properties) == "table", "Create expects an Instance and property table")
    local tween = Instance.new("Tween")
    tween.Instance = instance
    tween.TweenInfo = tweenInfo
    tween.Completed = Signal.new()
    function tween:Play()
        for property, value in pairs(properties) do self.Instance[property] = value end
        self.Completed:Fire("Completed")
    end
    function tween:Cancel() self.Completed:Fire("Cancelled") end
    function tween:Pause() end
    return tween
end



local function jsonString(value)
    local escapes = {
        ['"'] = '\\"', ['\\'] = '\\\\', ['\b'] = '\\b',
        ['\f'] = '\\f', ['\n'] = '\\n', ['\r'] = '\\r', ['\t'] = '\\t'
    }
    local parts = { '"' }
    for index = 1, #value do
        local character = string.sub(value, index, index)
        local byte = string.byte(value, index)
        if escapes[character] then
            table.insert(parts, escapes[character])
        elseif byte < 32 then
            table.insert(parts, string.format('\\u%04x', byte))
        else
            table.insert(parts, character)
        end
    end
    table.insert(parts, '"')
    return table.concat(parts)
end

local encodeJson
local function encodeInstance(instance)
    local properties = {}
    local propertyNames = {
        "Name", "Enabled", "DisplayOrder", "Position", "Size", "AnchorPoint", "Visible", "ZIndex",
        "ClipsDescendants", "Text", "TextColor3", "BackgroundColor3",
        "TextSize", "Font", "BackgroundTransparency", "TextTransparency", "TextScaled",
        "TextStrokeTransparency", "TextStrokeColor3",
        "Image", "ImageColor3", "ImageTransparency", "Rotation",
        "LayoutOrder", "BorderSizePixel", "TextWrapped", "TextXAlignment",
        "TextYAlignment", "Padding", "PaddingLeft", "PaddingRight", "PaddingTop",
        "PaddingBottom", "FillDirection", "HorizontalAlignment", "VerticalAlignment", "SortOrder",
        "FillDirectionMaxCells", "StartCorner", "CellSize", "CellPadding",
        "CornerRadius", "Color", "Thickness", "Transparency",
        "AspectRatio", "AspectType", "DominantAxis",
        "CanvasSize", "CanvasPosition", "ScrollingDirection", "ScrollingEnabled", "ScrollBarThickness",
        "MinSize", "MaxSize", "CFrame", "Anchored", "Material", "CanCollide",
        "CanTouch", "CanQuery", "CastShadow", "Orientation"
    }
    for _, propertyName in ipairs(propertyNames) do
        local value = instance[propertyName]
        if value ~= nil then
            table.insert(properties, jsonString(propertyName) .. ":" .. encodeJson(value))
        end
    end
    local children = {}
    for _, child in ipairs(instance:GetChildren()) do
        table.insert(children, encodeInstance(child))
    end
    return '{"className":' .. jsonString(instance.ClassName) ..
        ',"properties":{' .. table.concat(properties, ",") ..
        '},"children":[' .. table.concat(children, ",") .. ']}'
end

encodeJson = function(value)
    local valueType = type(value)
    if valueType == "nil" then return "null" end
    if valueType == "boolean" or valueType == "number" then return tostring(value) end
    if valueType == "string" then return jsonString(value) end
    if valueType ~= "table" then return "null" end
    local typeName = rawget(value, "__type")
    if typeName == "UDim" then
        return '{"__type":"UDim","Scale":' .. encodeJson(value.Scale) .. ',"Offset":' .. encodeJson(value.Offset) .. '}'
    elseif typeName == "UDim2" then
        return '{"__type":"UDim2","X":' .. encodeJson(value.X) .. ',"Y":' .. encodeJson(value.Y) .. '}'
    elseif typeName == "Vector2" or typeName == "Vector3" then
        return '{"__type":' .. jsonString(typeName) .. ',"X":' .. encodeJson(value.X) ..
            ',"Y":' .. encodeJson(value.Y) .. (typeName == "Vector3" and ',"Z":' .. encodeJson(value.Z) or "") .. '}'
    elseif typeName == "Color3" then
        return '{"__type":"Color3","R":' .. encodeJson(value.R) ..
            ',"G":' .. encodeJson(value.G) .. ',"B":' .. encodeJson(value.B) .. '}'
    elseif typeName == "CFrame" then
        return '{"__type":"CFrame","Position":' .. encodeJson(value.Position) .. '}'
    elseif typeName == "EnumItem" then
        return '{"__type":"EnumItem","Name":' .. jsonString(value.Name) ..
            ',"Value":' .. encodeJson(value.Value) .. ',"EnumType":' .. jsonString(value.EnumType.Name) .. '}'
    elseif rawget(value, "ClassName") then
        return encodeInstance(value)
    end
    return "{}"
end

function __fairwellSnapshot()
    local roots = {}
    for _, child in ipairs(players.LocalPlayer.PlayerGui:GetChildren()) do
        if child:IsA("ScreenGui") then
            table.insert(roots, encodeInstance(child))
        end
    end
    return '{"roots":[' .. table.concat(roots, ",") .. ']}'
end
local WORLD_SNAPSHOT_MAX_OBJECTS = 2000
local WORLD_SNAPSHOT_MAX_DEPTH = 32
local worldSnapshotCount = 0
local worldSnapshotTruncated = false

local function encodeWorldInstance(instance, depth)
    if depth > WORLD_SNAPSHOT_MAX_DEPTH or worldSnapshotCount >= WORLD_SNAPSHOT_MAX_OBJECTS then
        worldSnapshotTruncated = true
        return nil
    end
    if not instance:IsA("Model") and not instance:IsA("BasePart") and not instance:IsA("Folder") then return nil end
    worldSnapshotCount += 1
    local properties = {}
    local propertyNames = {
        "Name", "Size", "Position", "CFrame", "Color", "Transparency", "Anchored",
        "Material", "CanCollide", "CanTouch", "CanQuery", "CastShadow", "Orientation"
    }
    for _, propertyName in ipairs(propertyNames) do
        local value = instance[propertyName]
        if value ~= nil then
            table.insert(properties, jsonString(propertyName) .. ":" .. encodeJson(value))
        end
    end
    local children = {}
    for _, child in ipairs(instance:GetChildren()) do
        if worldSnapshotCount >= WORLD_SNAPSHOT_MAX_OBJECTS then
            worldSnapshotTruncated = true
            break
        end
        local encoded = encodeWorldInstance(child, depth + 1)
        if encoded then table.insert(children, encoded) end
    end
    return '{"className":' .. jsonString(instance.ClassName) ..
        ',"properties":{' .. table.concat(properties, ",") ..
        '},"children":[' .. table.concat(children, ",") .. ']}'
end

function __fairwellWorldSnapshot()
    local roots = {}
    worldSnapshotCount = 0
    worldSnapshotTruncated = false
    for _, child in ipairs(workspace:GetChildren()) do
        if worldSnapshotCount >= WORLD_SNAPSHOT_MAX_OBJECTS then
            worldSnapshotTruncated = true
            break
        end
        local encoded = encodeWorldInstance(child, 1)
        if encoded then table.insert(roots, encoded) end
    end
    return '{"roots":[' .. table.concat(roots, ",") .. '],"truncated":' ..
        (worldSnapshotTruncated and "true" or "false") .. '}'
end

