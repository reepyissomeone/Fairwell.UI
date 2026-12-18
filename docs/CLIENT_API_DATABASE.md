# Fairwell Client API Database

**Status:** Initial catalog  
**Scope:** Official Roblox engine APIs usable from client-side experience code, plus compatibility notes for Fairwell tooling.  
**Last reviewed:** 2026-12-18

This database is a developer reference, not an executor API specification. It documents supported Roblox APIs and their documented execution contexts. It does not provide injection, client tampering, anti-cheat bypass, or exploit functionality.

## How to read entries

Each entry records:
- **Type:** Roblox service or engine class.
- **Client context:** Where the API may be used.
- **Purpose:** What it is intended to do.
- **Fairwell status:** Initial support target, not a claim that ScriptBench already implements the API.
- **Notes:** Restrictions, deprecations, or platform considerations.

## Execution contexts

| Context | Meaning |
|---|---|
| LocalScript | Script running on a player's client in supported containers. |
| ModuleScript required by a LocalScript | Module executes in the requiring script's context. |
| Script with `RunContext = Client` | A Script explicitly configured to run on the client, where supported. |
| Server Script | Server-authoritative execution; not interchangeable with client execution. |
| Studio plugin | Runs in the Studio plugin environment, not the live player's client. |

Client availability is not equivalent to permission to change server-owned state. The server must validate gameplay-critical actions and data.

## Core client services

### Players
- **Type:** Service
- **Client context:** `LocalPlayer` is defined for LocalScripts and ModuleScripts required by them.
- **Purpose:** Access the local Player, connected players, and player-related events.
- **Important members:** `LocalPlayer`, `GetPlayers()`, `PlayerAdded`, `PlayerRemoving`.
- **Fairwell status:** Planned API surface.
- **Notes:** `Players.LocalPlayer` is not a general server-side player selector.

### RunService
- **Type:** Service
- **Client context:** Client scripts can use client lifecycle and frame events.
- **Purpose:** Determine runtime context and coordinate frame updates.
- **Important members:** `IsClient()`, `IsServer()`, `IsStudio()`, `PreRender`, `PreAnimation`, `PreSimulation`, `PostSimulation`, `Heartbeat`, `BindToRenderStep()`.
- **Fairwell status:** Planned API surface.
- **Notes:** Choose the frame event that matches the work. Prefer current task-scheduler guidance over blindly using legacy frame events.

### UserInputService
- **Type:** Service
- **Client context:** Client-only.
- **Purpose:** Read keyboard, mouse, touch, gamepad, and device input capabilities.
- **Important members:** `InputBegan`, `InputChanged`, `InputEnded`, `PreferredInput`, `TouchEnabled`, `KeyboardEnabled`, `GamepadEnabled`.
- **Fairwell status:** Planned API surface.
- **Notes:** Input events are affected by focus and UI processing. Design for touch and gamepad, not just keyboard/mouse.

### ContextActionService
- **Type:** Service
- **Client context:** Client-side LocalScripts.
- **Purpose:** Bind input to contextual actions and optionally create touch buttons.
- **Important members:** `BindAction()`, `BindActionAtPriority()`, `UnbindAction()`, `GetButton()`, `SetImage()`, `SetTitle()`, `SetDescription()`, `SetPosition()`. The newer Input Action System is recommended for many cross-platform action-mapping use cases.
- **Fairwell status:** Planned API surface.
- **Notes:** Roblox recommends considering the newer Input Action System for cross-platform action mapping.

### TweenService
- **Type:** Service
- **Client context:** Usable by client scripts for local visual animation.
- **Purpose:** Interpolate instance properties over time.
- **Important members:** `Create()`.
- **Fairwell status:** Planned API surface.
- **Notes:** A client-side visual tween does not make a server-authoritative gameplay change.

### Workspace and CurrentCamera
- **Type:** Service and Camera class
- **Client context:** Client scripts can read the local world and access `Workspace.CurrentCamera`.
- **Purpose:** World queries, camera control, and local visual behavior.
- **Important members:** `CurrentCamera`, camera `CFrame`, `FieldOfView`, `ViewportSize`.
- **Fairwell status:** Planned API surface.
- **Notes:** Camera changes are normally local presentation. Do not assume local changes replicate to the server.

### GuiService
- **Type:** Service
- **Client context:** Client-facing UI behavior.
- **Purpose:** UI navigation and core interface integration.
- **Fairwell status:** Planned API surface.
- **Notes:** Individual members can have platform or security-context restrictions; verify each member before adding it to a compatibility claim.

### User interface classes
- **Classes:** `ScreenGui`, `Frame`, `TextLabel`, `TextButton`, `ImageLabel`, `ImageButton`, `ScrollingFrame`, `UIListLayout`, `UICorner`, `UIStroke`, `UIGradient`.
- **Client context:** Commonly created or controlled from LocalScripts under `PlayerGui`.
- **Purpose:** Build the player's interface.
- **Fairwell status:** High-priority preview/runtime target.
- **Notes:** Preview fidelity requires matching layout, sizing, constraints, text measurement, Z ordering, and input behavior—not just drawing rectangles.

### HttpService
- **Type:** Service
- **Client context:** Availability and request permissions depend on the specific member and environment.
- **Purpose:** JSON encode/decode and HTTP-related functionality.
- **Fairwell status:** Partial compatibility target.
- **Notes:** Do not assume a live client script can make arbitrary HTTP requests. Studio settings, experience permissions, and Roblox restrictions apply. JSON utility methods are distinct from network access.

### SoundService
- **Type:** Service
- **Client context:** Client-side audio behavior.
- **Purpose:** Audio playback configuration and client audio behavior.
- **Fairwell status:** Planned API surface.
- **Notes:** Asset permissions and experience configuration still apply.

### Lighting
- **Type:** Service
- **Client context:** Some visual effects can be changed locally for presentation.
- **Purpose:** Lighting and atmosphere settings.
- **Fairwell status:** Planned API surface.
- **Notes:** Local visual changes should not be treated as authoritative world state.

## Important client/server boundary

A LocalScript is not a trusted authority. The client can request an action, but the server should validate:
- currency, inventory, and rewards;
- damage, hit results, and cooldowns;
- purchases and entitlements;
- teleport and progression decisions;
- any action that affects other players or persistent state.

Use RemoteEvents and RemoteFunctions only as communication mechanisms, not as proof that a request is legitimate.

## Nonstandard executor functions

Names such as `getgenv`, `getrenv`, `getrawmetatable`, `identifyexecutor`, `gethui`, and `saveinstance` are not part of the official Roblox engine API documented here.

Fairwell should classify these as **nonstandard / unsupported dependencies** rather than silently pretending they exist. This database does not implement executor injection or security-bypass behavior.

## Fairwell compatibility labels

| Label | Meaning |
|---|---|
| Supported | Implemented and covered by tests in the named Fairwell runtime. |
| Partial | Only a documented subset is implemented. |
| Planned | Intended target; not implemented or verified yet. |
| Unsupported | Deliberately unavailable in the current runtime. |
| Context-restricted | Valid only in specific Roblox execution contexts or permissions. |
| Deprecated | Roblox marks the member or pattern as deprecated; prefer its documented replacement. |

**Current baseline:** All APIs in this initial document are research/catalog entries. They are not claims of completed ScriptBench runtime support.

## Official references

- [Roblox scripting services](https://create.roblox.com/docs/scripting/services)
- [Players](https://create.roblox.com/docs/reference/engine/classes/Players)
- [Player](https://create.roblox.com/docs/reference/engine/classes/Player)
- [RunService](https://create.roblox.com/docs/reference/engine/classes/RunService)
- [UserInputService](https://create.roblox.com/docs/reference/engine/classes/UserInputService)
- [ContextActionService](https://create.roblox.com/docs/reference/engine/classes/ContextActionService)
- [TweenService](https://create.roblox.com/docs/reference/engine/classes/TweenService)
- [GuiObject](https://create.roblox.com/docs/reference/engine/classes/GuiObject)
- [Mouse (legacy; prefer UserInputService for new input code)](https://create.roblox.com/docs/reference/engine/classes/Mouse)
- [Client-server runtime security](https://create.roblox.com/docs/scripting/security/client-server-boundary)

## Maintenance rules

1. Verify every member against the current Creator Hub reference before marking it Supported.
2. Record exact class/member names and deprecation status.
3. Record execution context and security/capability restrictions per member where documented.
4. Add runnable Studio tests before changing a Fairwell status to Supported.
5. Keep engine API facts separate from Fairwell-specific helper functions.
