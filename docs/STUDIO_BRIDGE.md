# Fairwell Studio Bridge

The bridge moves a Luau script from Fairwell.UI into a Roblox Studio place using Studio's supported plugin APIs. It does not attach to or control the published Roblox game client.

## What it does

- Adds a **Fairwell Studio** toolbar button in Roblox Studio.
- Accepts Luau source pasted from the Fairwell.UI editor.
- Creates or updates `StarterPlayer > StarterPlayerScripts > FairwellClient` as a `LocalScript`.
- Opens the installed script in Studio's script editor.
- Lets you test it with Studio's normal **Play** mode.

The plugin updates only the currently open Studio place. It does not publish the place or upload anything to Roblox.

## Install the plugin (Windows)

1. Download [FairwellStudioPlugin.lua](../studio-plugin/FairwellStudioPlugin.lua) from this repository using GitHub's **Raw** or **Download** option.
2. Close Roblox Studio.
3. Open the local Studio plugins folder: `%LOCALAPPDATA%\Roblox\Plugins`. Create the `Plugins` folder if it does not exist.
4. Put `FairwellStudioPlugin.lua` in that folder.
5. Reopen Roblox Studio. Find **Fairwell Studio** in the Plugins toolbar and click it.

Only install plugin code you have reviewed and trust. The source is included in this repository.

## Send a script from Fairwell.UI

1. Open the [Fairwell.UI web client](https://reepyissomeone.github.io/Fairwell.UI/).
2. Put your script in the editor. Use **Copy for Roblox** (or **Save .luau** if clipboard access is unavailable).
3. In Studio, click **Fairwell Studio** and paste the source into the large code box.
4. Click **Install / Update LocalScript**.
5. Click **Play** in Studio to run the LocalScript.

The included example creates a ScreenGui under `Players.LocalPlayer.PlayerGui`, which is appropriate for a LocalScript in `StarterPlayerScripts`.

## Current limitations

- Roblox Studio is a desktop application. The web editor can be opened on a phone, but this plugin must run inside desktop Roblox Studio; it cannot be installed into the regular Roblox mobile app.
- The bridge currently imports source code, not arbitrary UI preview trees or project assets.
- The preview runtime is a subset of Roblox behavior. Passing Fairwell's local preview does not guarantee that every API or GUI behavior is supported by the real engine.
- The plugin does not publish your experience. Use Studio's normal publishing workflow after you have tested the place.
- The plugin uses `ScriptEditorService:UpdateSourceAsync`. If the installed Studio version or plugin permissions reject a source update, the plugin reports the error and does not claim the script was installed.

## Security boundary

This integration uses the official Roblox Studio plugin environment and ordinary LocalScripts. It does not inject into the Roblox player, bypass platform protections, or provide unauthorized execution in other people's experiences.
