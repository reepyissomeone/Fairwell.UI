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
3. Name the ModuleScript exactly `FairwellUI`. You can leave its source empty; the GitHub publishing workflow injects the current source.
4. Create a **LocalScript** under `StarterPlayer > StarterPlayerScripts` and name it exactly `FairwellClient`. You can leave its source empty too.
5. Save the full place as an XML `.rbxlx` file and add it to this repository at `roblox/place.rbxlx` (the publishing section below explains the phone-based publish step).

Once published, open the experience in the Roblox Android app to test touch behavior on the actual device. The web editor's preview is a separate simulation; it does not connect to a live Roblox session.

## Updating Fairwell from a phone

After the one-time place export, edit `roblox/FairwellUI.luau` and `roblox/examples/BasicMobileDemo.client.luau` in the repository from your phone (or draft code in Fairwell.UI, save it, then replace the corresponding GitHub file). The publish workflow injects those two current files into `roblox/place.rbxlx` before uploading, so you do not need to reopen Studio for ordinary script updates.

## Safety and boundaries

Fairwell uses standard Roblox Luau and supported experience APIs. It does not execute code inside unrelated games, inject into the Roblox player, bypass Roblox permissions, or publish on your behalf.

## Publish from GitHub after the initial Studio setup

Roblox's Open Cloud Assets API can publish an existing XML place file. Fairwell includes a manual GitHub Actions workflow at **Actions > Publish Fairwell place to Roblox > Run workflow**. This is useful from the GitHub mobile app or a phone browser.

### One-time setup

1. In Roblox Studio, open the experience you intend to update.
2. Install the Fairwell ModuleScript and demo LocalScript using the Studio setup above.
3. Test the place, then use **File > Save to File** and choose the XML `.rbxlx` format. Do not use a blank template; this file is the complete place that will be published.
4. Add that file to this repository at exactly `roblox/place.rbxlx`.
5. In Creator Dashboard, create a user-owned Open Cloud API key scoped to the target experience with the **universe:publish** permission. Keep the key private. Roblox's current guide says group-owned keys cannot be granted this publish permission.
6. In GitHub repository Settings > Secrets and variables > Actions:
   - Add repository secret `ROBLOX_API_KEY` containing the key.
   - Add repository variable `ROBLOX_PLACE_ID` containing the numeric Place ID for the place you intend to update.

### Publish from your phone

1. Open the repository's **Actions** tab.
2. Select **Publish Fairwell place to Roblox**.
3. Tap **Run workflow** on the `main` branch.
4. Wait for the workflow to report a confirmed published version.

The workflow is manual-only. It checks for the secret, place ID, and `roblox/place.rbxlx`; replaces the source of the `FairwellUI` ModuleScript and `FairwellClient` LocalScript in the XML place file with the latest repository files; uploads the result to Roblox; polls the asynchronous operation; and reports success only when Roblox confirms `isPublished: true`. It does not print or store the API key in the repository.

**Important:** publishing replaces the target place with the contents of `roblox/place.rbxlx`. Keep the file current and review the commit before running the workflow. The workflow does not merge your current live place with later changes automatically. If you cannot use Studio for the initial export/import, a trusted collaborator with edit/publish access must perform that one-time setup and provide the exported place file. Afterward, you can edit the two `.luau` source files in the repository and trigger publishing from Android.

Roblox references:
- [Place publishing guide](https://create.roblox.com/docs/cloud/guides/usage-place-publishing)
- [Manage Open Cloud API keys](https://create.roblox.com/docs/cloud/auth/api-keys)
