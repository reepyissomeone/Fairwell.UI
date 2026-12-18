# Roblox Client API Research Notes

**Research pass:** 2026-12-18  
**Primary source:** Roblox Creator Documentation retrieved through Context7  
**Scope:** Official Roblox engine APIs and client execution behavior.  
**Purpose:** Inform Fairwell's API catalog, Luau compatibility checker, and sandbox runtime design.

> These notes summarize documentation surfaced during this research pass. They are not a complete dump of every member in each class. Always verify the exact member page before implementing a compatibility claim.

## Findings that materially affect Fairwell

1. **Client context must be modeled explicitly.** A LocalScript runs on the player's device. The Players service's `LocalPlayer` identifies the player whose client is running that script.
2. **UserInputService is client-only.** Roblox documentation says its properties, methods, and events are usable from a LocalScript, a ModuleScript required by a LocalScript, or a Script whose `RunContext` is `Client`.
3. **RunService:IsClient() is a context test, not a permission bypass.** It returns true for LocalScripts, modules required by LocalScripts, and Scripts with client RunContext.
4. **Workspace.CurrentCamera is the supported camera lookup.** Roblox explicitly recommends using this property instead of searching Workspace for a child named `Camera`.
5. **Camera replacement is destructive.** Setting CurrentCamera can destroy other Camera objects in Workspace, including the previous CurrentCamera. Setting it to nil or a non-Workspace camera can cause a new Camera to be created. Fairwell should model this behavior carefully rather than treating CurrentCamera as an ordinary child reference.
6. **Input coordinates need inset awareness.** UserInputService:GetMouseLocation() returns pixel coordinates from the top-left of the screen and does not account for ScreenInsets. GuiService:GetGuiInset() can be used to obtain insets. The result can be undetermined when the pointer is offscreen or the device has no mouse.
7. **ScreenGui safe areas are significant.** ScreenGui.ScreenInsets controls safe area handling. CoreUISafeInsets keeps descendants clear of Roblox top-bar UI and device cutouts. Setting insets to None can place UI behind core UI or device cutouts; Roblox notes it should only be used for noninteractive content.
8. **IgnoreGuiInset is related to ScreenInsets.** When IgnoreGuiInset is false (default), ScreenInsets is CoreUISafeInsets. When set true while ScreenInsets is CoreUISafeInsets, it changes to DeviceSafeInsets.
9. **Remote arguments have serialization limits.** Functions passed through RemoteEvents or RemoteFunctions do not replicate; the receiving side gets nil for the function value. A compatibility checker should flag function-valued remote arguments as invalid/non-replicable.
10. **Sound listener defaults to the camera.** SoundService:GetListener() returns a tuple describing listener type and the associated object/position. By default, the listener is Workspace.CurrentCamera; SetListener() changes it.
11. **GuiService platform checks require care.** GuiService:IsTenFootInterface() indicates the ten-foot console UI mode, but Roblox documentation says it is not recommended as a general way to verify console usage.
12. **TweenService is a preferred camera-animation path.** Roblox's Camera reference gives a TweenService camera tween example as the alternative to the deprecated Camera:Interpolate pattern.

## API notes by service/class

### Players and LocalPlayer

- Obtain the service with `game:GetService("Players")`.
- In client execution, `Players.LocalPlayer` refers to the player whose client is executing.
- Use this as the root for client-owned UI and character-related workflows.
- Do not assume LocalPlayer is meaningful in server execution.
- Example:

```lua
local Players = game:GetService("Players")
local player = Players.LocalPlayer
```

**Fairwell implications**
- Runtime context should be tracked alongside service lookup.
- A server-mode sandbox should not fabricate a valid LocalPlayer.
- Add tests for LocalScript, client ModuleScript, and server contexts separately.

Reference: [Players](https://create.roblox.com/docs/reference/engine/classes/Players), [LocalScript](https://create.roblox.com/docs/reference/engine/classes/LocalScript).

### LocalScript and client RunContext

Roblox describes LocalScript as a Luau source container that executes on the player's device rather than the server. It can access client-only objects such as the player's Camera. A Script can also run in client context when its RunContext is Client, where supported.

**Fairwell implications**
- Distinguish script container type from runtime context.
- Model LocalScript and Script-with-RunContext=Client as client contexts.
- ModuleScripts inherit the context of the script requiring them; they do not create a separate execution context.
- Do not treat Studio plugin context as equivalent to a live player client.

References: [LocalScript](https://create.roblox.com/docs/reference/engine/classes/LocalScript), [RunContext](https://create.roblox.com/docs/reference/engine/enums/RunContext).

### RunService

Confirmed member detail:
- `RunService:IsClient(): boolean` returns whether the current environment is client context.
- Documented true cases include LocalScripts, ModuleScripts required by LocalScripts, and Scripts with RunContext Client.

Confirmed `BindToRenderStep(name: string, priority: int, function: Function): ()` is client-only; lower numeric priorities execute earlier, and equal-priority ordering is not guaranteed. Roblox's default player input and camera control priorities are 100 and 200 respectively. Unbind by the exact name with `UnbindFromRenderStep(name)`. `PreRender(deltaTimeRender: double)` fires before rendering with delta time in seconds. PreRender and BindToRenderStep are client-only. PreAnimation, PreSimulation, PostSimulation, and Heartbeat are separate frame phases and should not be blanket-classified as client-only; consult Task Scheduler for the appropriate phase and execution context. RenderStepped is superseded by PreRender, and Stepped is superseded by PreSimulation.

**Fairwell implications**
- Implement IsClient as a query of the runtime context, not a heuristic.
- Keep frame scheduler events distinct; do not alias them all to one generic update callback.
- Test ordering, delta-time units, connection lifecycle, and disconnect behavior.

Reference: [RunService](https://create.roblox.com/docs/reference/engine/classes/RunService).

### UserInputService

Roblox explicitly documents this service as client-side only. Its properties, methods, and events can be used in:
- LocalScripts;
- ModuleScripts required by LocalScripts;
- Scripts with RunContext Client.

Confirmed member detail:
- `GetMouseLocation(): Vector2` returns the current mouse screen location in pixels relative to the top-left.
- It does not account for ScreenInsets.
- `GuiService:GetGuiInset()` provides inset information.
- The returned mouse position can be undetermined when offscreen or when the device does not have a mouse.

**Fairwell implications**
- Build input abstractions for keyboard, mouse, touch, and gamepad.
- Do not assume a mouse exists on mobile or console.
- Keep raw screen coordinates and inset-adjusted GUI coordinates distinct.
- Respect UI focus and processed-input state.

Reference: [UserInputService](https://create.roblox.com/docs/reference/engine/classes/UserInputService).

### ContextActionService

Confirmed signatures and behavior:
- `BindAction(actionName: string, functionToBind: Function, createTouchButton: boolean, inputTypes: Tuple): ()`.
- `BindActionAtPriority()` adds a priority argument after `createTouchButton`; higher priorities run before lower priorities.
- The callback receives `(actionName: string, inputState: Enum.UserInputState, inputObject: InputObject)`. Returning `ContextActionResult.Pass` lets the next matching action handler run; sinking the input stops propagation.
- `UnbindAction(actionName)` removes the named binding. `GetButton(actionName)` returns the generated touch ImageButton only when one exists; otherwise it returns nil. `SetImage`, `SetTitle`, `SetDescription`, and `SetPosition` customize the generated touch button.
- The documented BindAction touch-button path has a maximum of seven buttons. Roblox currently recommends considering the newer Input Action System for cross-platform action mapping.

**Fairwell implications**
- A preview runtime should model action binding and unbinding, including callback state.
- Mobile touch buttons are a first-class behavior to test.
- Avoid silently mapping ContextActionService to UserInputService; their abstractions differ.

Reference: [ContextActionService](https://create.roblox.com/docs/reference/engine/classes/ContextActionService).

### TweenService and Camera animation

Confirmed signature: `TweenService:Create(instance: Instance, tweenInfo: TweenInfo, propertyTable: Dictionary): Tween`. The returned Tween must be played with `:Play()`, and a Tween is unique to its target instance. If two active tweens target the same property on the same instance, the newer tween cancels/overwrites the earlier one for that property. TweenInfo with RepeatCount below zero (use `-1`) creates an indefinite loop. Roblox's Camera reference demonstrates using TweenService:Create to animate a Scriptable camera, with a property-goal table for CFrame and Focus. Roblox presents this as the recommended alternative to Camera:Interpolate.

**Fairwell implications**
- TweenService needs generic property interpolation, not just UI-specific animation.
- TweenInfo easing style/direction and playback lifecycle matter.
- Do not prioritize deprecated Camera:Interpolate as the camera animation implementation.

References: [TweenService](https://create.roblox.com/docs/reference/engine/classes/TweenService), [Camera](https://create.roblox.com/docs/reference/engine/classes/Camera).

### Workspace.CurrentCamera

Confirmed behavior:
- CurrentCamera is the Camera object used by the local player.
- Roblox recommends accessing it through `Workspace.CurrentCamera`, rather than searching for a child named Camera.
- Setting CurrentCamera causes other Camera objects in Workspace to be destroyed, including the previous CurrentCamera.
- Setting it to nil or to a Camera not descended from Workspace can result in a newly created Camera being assigned.

**Fairwell implications**
- Keep CurrentCamera as a special property with lifecycle side effects.
- Do not implement it as a simple name-based child lookup.
- Add tests for camera replacement, nil assignment, and camera destruction behavior.

References: [Workspace](https://create.roblox.com/docs/reference/engine/classes/Workspace), [Camera](https://create.roblox.com/docs/reference/engine/classes/Camera).

### GuiService and ScreenGui

Confirmed member detail:
- `GuiService:IsTenFootInterface(): boolean` indicates whether the client is using the ten-foot console UI.
- Roblox warns that this is not recommended for general console detection.
- `ScreenGui.ScreenInsets` controls safe-area insets for descendants.
- CoreUISafeInsets keeps GUI descendants clear of Roblox top-bar UI and device cutouts.
- None may allow UI to be obscured by core UI or device cutouts and is only recommended for noninteractive content.
- `IgnoreGuiInset` defaults false; when true while ScreenInsets is CoreUISafeInsets, ScreenInsets changes to DeviceSafeInsets.

**Fairwell implications**
- UI preview must account for safe areas, top bar offsets, and cutouts.
- Do not conflate ten-foot UI mode with a definitive platform detector.
- Add viewport profiles for mobile, desktop, and console-like layouts.

References: [GuiService](https://create.roblox.com/docs/reference/engine/classes/GuiService), [ScreenGui](https://create.roblox.com/docs/reference/engine/classes/ScreenGui).

### SoundService

Confirmed member detail:
- `SoundService:GetListener()` returns a tuple containing the listener type and a second value dependent on the listener type.
- For Camera listener type, the camera is used and no listener object is returned.
- Other listener types can return a CFrame or BasePart.
- By default, the listener is Workspace.CurrentCamera; SetListener() changes it.

**Fairwell implications**
- Audio preview should model listener selection separately from sound instances.
- The return value is a tuple, not a single object.
- Keep audio capability and asset permission constraints explicit.

Reference: [SoundService](https://create.roblox.com/docs/reference/engine/classes/SoundService).

### HttpService

The catalog intentionally distinguishes JSON utility methods from HTTP networking. Roblox documents GetAsync(), PostAsync(), and RequestAsync() as experience-server HTTP request methods; they cannot be used from LocalScripts. Studio plugins can use HttpService for network access, subject to plugin network permission prompts. Experience HTTP requests must be enabled in the experience's security settings. JSONEncode(), JSONDecode(), and GenerateGUID() are separate utility methods and should not be conflated with network access.

**Fairwell implications**
- JSONEncode/JSONDecode can be separate compatibility targets from network requests.
- Represent network availability as capability- and context-dependent.
- Never silently provide a broad unrestricted HTTP implementation as if it were Roblox client behavior.

Reference: [HttpService](https://create.roblox.com/docs/reference/engine/classes/HttpService), [In-game HTTP requests](https://create.roblox.com/docs/cloud-services/http-service).

### RemoteEvent and RemoteFunction

Confirmed replication rule:
- Functions passed as arguments through a RemoteEvent or RemoteFunction do not replicate; the receiving side receives nil for that function argument.

Security principle:
- The client is not authoritative. Server handlers must validate all client-originated requests and state changes that affect gameplay, progression, purchases, inventory, damage, or other players.

**Fairwell implications**
- Add static warnings for function values in remote payloads.
- Model serialization constraints explicitly.
- Never represent a client remote call as proof that the server accepted or applied the requested action.

References: [Remote events](https://create.roblox.com/docs/scripting/events/remote), [Client-server boundary](https://create.roblox.com/docs/scripting/security/client-server-boundary).

## Suggested Fairwell implementation priority

| Priority | Area | Why |
|---|---|---|
| P0 | Execution context, LocalPlayer, RunService:IsClient | Prevents incorrect client/server assumptions |
| P0 | Instance tree and PlayerGui/ScreenGui | Foundation for UI preview and runtime |
| P0 | ScreenInsets and GuiObject layout | Required for mobile-safe Roblox-like UI |
| P1 | UserInputService | Needed for interactive previews |
| P1 | TweenService | Needed for UI and camera animation |
| P1 | Workspace.CurrentCamera | Needed for camera-aware experiences |
| P1 | ContextActionService | Needed for contextual and touch input |
| P2 | SoundService | Audio preview and listener behavior |
| P2 | GuiService | UI navigation and platform-specific behavior |
| P2 | HttpService | JSON and restricted networking model |

## Test matrix to add before claiming compatibility

- Client LocalScript: LocalPlayer exists; IsClient true.
- Server Script: IsClient false; no fabricated LocalPlayer.
- Client-required ModuleScript: inherits client context.
- Server-required ModuleScript: inherits server context.
- UserInputService unavailable in server context.
- CurrentCamera returns the active camera, not a name-based Workspace child.
- CurrentCamera replacement follows documented destruction/recreation side effects.
- Mouse coordinates remain raw screen coordinates; inset handling is separate.
- ScreenGui safe-area modes affect layout bounds.
- Tween completion, cancellation, and playback state are deterministic.
- Remote payloads containing functions are rejected or represented as non-replicable.
- SoundService listener tuple is represented with its listener type and associated value.

## Research limitations

This pass retrieved targeted documentation excerpts, not the complete class API reference for every listed service. In particular, exact signatures for every ContextActionService, TweenService, HttpService, Lighting, Players, and RunService member still require per-member verification. Keep those entries in Planned status until verified and tested.

## Primary official references

- [Roblox Creator Documentation](https://create.roblox.com/docs)
- [Players](https://create.roblox.com/docs/reference/engine/classes/Players)
- [LocalScript](https://create.roblox.com/docs/reference/engine/classes/LocalScript)
- [RunService](https://create.roblox.com/docs/reference/engine/classes/RunService)
- [UserInputService](https://create.roblox.com/docs/reference/engine/classes/UserInputService)
- [ContextActionService](https://create.roblox.com/docs/reference/engine/classes/ContextActionService)
- [TweenService](https://create.roblox.com/docs/reference/engine/classes/TweenService)
- [Workspace](https://create.roblox.com/docs/reference/engine/classes/Workspace)
- [Camera](https://create.roblox.com/docs/reference/engine/classes/Camera)
- [GuiService](https://create.roblox.com/docs/reference/engine/classes/GuiService)
- [ScreenGui](https://create.roblox.com/docs/reference/engine/classes/ScreenGui)
- [SoundService](https://create.roblox.com/docs/reference/engine/classes/SoundService)
- [HttpService](https://create.roblox.com/docs/reference/engine/classes/HttpService)
- [Remote events](https://create.roblox.com/docs/scripting/events/remote)
- [Client-server security](https://create.roblox.com/docs/scripting/security/client-server-boundary)
