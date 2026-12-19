# Roblox Compatibility Status

This file is the source of truth for what the Fairwell preview runtime actually implements. The API database contains a much larger Roblox catalogue; catalogue entries are not automatically available at runtime.

## Implemented preview behavior

| Area | Current behavior |
|---|---|
| Luau | Luau VM execution in a fresh Web Worker (browser) or Node worker (CLI) |
| Output | print/warn capture, bounded output, structured errors, return values |
| Safety controls | 20 s browser runtime-initialization deadline plus a 2.5 s script-execution deadline; 2 s CLI default timeout; worker termination; 1 MB browser source limit |
| Instance tree | Instance.new for the classes listed below, Parent, Name, ClassName, GetChildren, GetDescendants, FindFirstChild, immediate-only WaitForChild, GetFullName, IsA, Clone, Destroy |
| Signals | Connect, Once, Disconnect, Fire; Changed, ChildAdded, ChildRemoved, AncestryChanged, property-changed signals |
| Attributes | GetAttribute and SetAttribute |
| Datatypes | Basic Vector2, Vector3, UDim, UDim2, Color3, CFrame position-only, TweenInfo constructors |
| Enums | Small explicit subsets of UserInputType, KeyCode, Material, Font, EasingStyle, EasingDirection, ZIndexBehavior, FillDirection, SortOrder |
| Services | Players, Workspace, RunService, UserInputService, TweenService, ReplicatedStorage, Lighting, SoundService, CollectionService, HttpService, StarterGui, StarterPlayer, GuiService, ProximityPromptService |
| Players | One synthetic LocalPlayer with a PlayerGui folder; GetPlayers and GetPlayerFromCharacter |
| RunService | Event signal objects exist but do not tick automatically |
| UserInputService | Browser host estimates TouchEnabled, KeyboardEnabled, and MouseEnabled from touch-point and pointer capabilities; CLI defaults to desktop; input events are not dispatched |
| TweenService | Create returns a preview tween; Play applies target properties immediately and fires Completed |
| World preview | Workspace Model, Part, and MeshPart hierarchy snapshots; Part boxes rendered in WebGL with basic position, size, orientation, color, and transparency; mouse/touch orbit and zoom; unanchored Parts receive local gravity and collide with the ground plane and anchored axis-aligned Parts |
| UI preview | Enabled ScreenGui roots under LocalPlayer.PlayerGui sorted by DisplayOrder; basic Frame, TextLabel, TextButton, TextBox, ImageLabel, ImageButton layout and styling; TextWrapped and TextXAlignment/TextYAlignment; fixed-cell UIGridLayout, non-wrapping UIListLayout with UIPadding; UIAspectRatioConstraint and UISizeConstraint sizing; native browser scrolling for ScrollingFrame with explicit CanvasSize and axis controls; UICorner rounded corners and UIStroke outlines |

## Instance classes in the preview shim

The shim currently recognizes: Folder, Players, Workspace, RunService, UserInputService, TweenService, ReplicatedStorage, Lighting, SoundService, CollectionService, HttpService, StarterGui, StarterPlayer, GuiService, ProximityPromptService, Tween, Model, PVInstance, BasePart, Part, MeshPart, Camera, Player, GuiBase2d, LayerCollector, ScreenGui, BillboardGui, SurfaceGui, GuiObject, GuiButton, Frame, ScrollingFrame, TextLabel, TextButton, TextBox, ImageLabel, ImageButton, UIComponent, UIListLayout, UIGridLayout, UIPadding, UICorner, UIStroke, and UIAspectRatioConstraint.

Recognized does not mean fully simulated. Some classes exist only for inheritance checks or tree construction.

## Explicitly not implemented

- Live Roblox client connection, process injection, or game-session script execution.
- Full Roblox physics: current gravity and static AABB landing are simplified previews; dynamic-vs-dynamic collisions, rotated collision shapes, friction, elasticity, constraints, forces, assemblies, and accurate collision events are not implemented. Replication, networking, RemoteEvents, RemoteFunctions, and server authority are also unsupported.
- Real Roblox input events, device sensors, or automatic RunService frame events.
- The task scheduler, yielding, coroutines tied to engine frames, and asynchronous WaitForChild behavior.
- Full CFrame math, vector arithmetic, full Enum catalogue, or all Roblox datatypes. Part CFrame currently exposes position-only data in the world snapshot.
- Actual Tween interpolation, easing, repeats, cancellation semantics, or timing.
- Full GUI layout semantics: UIListLayout is a limited non-wrapping approximation; UIPadding is applied only with that layout. UIGridLayout is a fixed-cell approximation without flexible sizing or automatic content sizing; UIAspectRatioConstraint uses basic proportional fitting; UISizeConstraint clamps pixel dimensions to MinSize/MaxSize; several other UI components are not rendered. UICorner and UIStroke are basic CSS approximations, not pixel-identical Roblox rendering. Text wrapping and alignment map to CSS flex/text layout and do not reproduce Roblox font metrics; TextScaled, rich-text markup, grapheme clipping, and full text measurement remain unsupported.
- Asset loading, image/audio playback, text measurement, rich text, and full clipping/ZIndex parity. ScrollingFrame supports explicit CanvasSize and native browser scrolling; AutomaticCanvasSize, scroll bar skinning/insets, and engine-specific touch elasticity are not simulated.
- Any member marked hidden, non-scriptable, security-restricted, deprecated, or unavailable in the selected Roblox context unless separately and explicitly implemented.

## Compatibility policy

Every addition must have a regression test. If a behavior is approximated, label it as an approximation. Unsupported APIs should fail clearly rather than return fake success. The engine API catalogue remains a reference and diagnostics source, not a runtime promise.
