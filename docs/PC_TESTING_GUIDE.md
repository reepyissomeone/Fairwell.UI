# Testing Fairwell on a PC

Fairwell currently ships as a browser-based desktop client (not a Windows executable). It runs on Windows, macOS, and Linux in a modern browser. Luau runs in an isolated Web Worker.

## Option A: Run the development version (recommended)

Requirements: Windows 10/11, macOS, or Linux; Node.js 22 LTS or newer; Git.

1. Install Node.js 22 LTS from https://nodejs.org/.
2. Install Git from https://git-scm.com/ if needed.
3. Open PowerShell (Windows) or a terminal.
4. Run:

```powershell
git clone https://github.com/reepyissomeone/Fairwell.UI.git
cd Fairwell.UI
npm install
npm run dev
```

5. Open the local URL printed by Vite (normally http://localhost:5173/).
6. Press Run with the included example loaded. Check the output panel and preview.

To stop the server, press Ctrl+C in the terminal.

## Option B: Test the production build

```powershell
npm install
npm run build
npm run preview
```

Open the URL printed by Vite (normally http://localhost:4173/).

## Option C: Download the ready-built site from GitHub Actions

1. Open https://github.com/reepyissomeone/Fairwell.UI/actions.
2. Open the newest successful Fairwell UI Runtime and API Checks run.
3. Scroll to Artifacts and download fairwell-luau-web-client.
4. Extract the ZIP.
5. Serve the extracted folder using a local HTTP server. Do not open index.html directly as a file:// URL; browser modules and workers require an HTTP origin.

If Node.js is installed, open a terminal in the extracted folder and run:

```powershell
npx --yes http-server . -p 4173
```

Then open http://localhost:4173/.

## First test checklist

- [ ] The page loads and says Runtime ready.
- [ ] The example is present in the editor.
- [ ] Run completes without a runtime error.
- [ ] Console shows the created ScreenGui and child count.
- [ ] Preview shows the navy panel, title, and preview button.
- [ ] Open .luau imports a local script.
- [ ] Save .luau downloads the current editor contents.
- [ ] A syntax error is reported instead of freezing the page.
- [ ] A non-terminating script is stopped by the execution timeout.

## Report a problem

Include browser name/version, operating system, exact script, console output, and expected behavior. Never include passwords, authentication tokens, or private Roblox session data.

## Current limitations

This is a standalone Luau development and preview environment. It is not a native Windows application and does not execute scripts inside the official Roblox client. Its Roblox API shim implements a documented subset; unsupported APIs should not be assumed to work.