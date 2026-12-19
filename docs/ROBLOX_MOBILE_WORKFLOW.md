# Get Fairwell running in Roblox (including on Android)

## The important distinction

Fairwell's editor is a web app and can be used from an Android browser. Roblox's Android player cannot install Studio plugins, import ModuleScripts, or modify an experience's files. Roblox Studio is the supported authoring environment for adding the runtime to an experience.

The practical workflow is therefore:

1. Design/edit on your phone in Fairwell.UI.
2. A Roblox experience owner or collaborator imports the Fairwell runtime into the experience once using Roblox Studio on a supported desktop.
3. The experience is published through Roblox's normal publishing flow.
4. Open that published experience in the regular Roblox Android app. Fairwell UI is then ordinary in-experience Roblox GUI and supports touch through Roblox's `GuiButton.Activated` event.

There is no supported way for a phone-only browser to inject Fairwell into an arbitrary Roblox game or install a custom runtime into the Roblox app. Fairwell intentionally does not attempt that.

## Runtime files

- `roblox/FairwellUI.luau` — reusable ModuleScript source.
- `roblox/examples/BasicMobileDemo.client.luau` — example LocalScript.

The module creates a ScreenGui under the local player's PlayerGui and provides:
- `Fairwell.new(options)`
- `:Frame(properties)`
- `:Text(properties)`
- `:Button(properties)` with touch/mouse activation callback
- `:GetTheme()`, `:SetTheme(theme)`, and `:Destroy()`

This is an initial, intentionally small runtime API. It is not yet a full implementation of every Roblox GUI class or every visual feature in the web preview.

## One-time Studio setup

1. Open the experience in Roblox Studio.
2. Create a **ModuleScript** under `ReplicatedStorage` and name it `FairwellUI`.
3. Replace its contents with `roblox/FairwellUI.luau` from this repository.
4. Create a **LocalScript** under `StarterPlayer > StarterPlayerScripts`.
5. Paste `roblox/examples/BasicMobileDemo.client.luau` into that LocalScript.
6. Press **Play** in Studio and check the UI at desktop and phone-like viewport sizes.
7. Publish the experience using Studio's normal **File > Publish to Roblox** flow.

Once published, open the experience in the Roblox Android app to test touch behavior on the actual device. The web editor's preview is a separate simulation; it does not connect to a live Roblox session.

## Updating Fairwell from a phone

After the runtime has been installed once, you can edit scripts in the Fairwell web client on Android and use **Save .luau** or **Copy for Studio** to hand updated source to the experience maintainer. The actual place file still needs to be updated and republished through Studio. A Studio-capable collaborator can do this if you do not have access to a desktop.

## Safety and boundaries

Fairwell uses standard Roblox Luau and supported experience APIs. It does not execute code inside unrelated games, inject into the Roblox player, bypass Roblox permissions, or publish on your behalf.
