# OpenBot Theme

[简体中文](README.zh-CN.md)

A third-party theme for [OpenBot](https://github.com/nightly-labs/openbot), inspired by Grok Bot's UI. Version 5 adds neutral light and dark glass surfaces, a branch menu in the centered conversation title, and a four-column workspace drawer. The composer shows context usage and estimated generation speed.

The theme loads over the local Chrome DevTools Protocol (CDP). OpenBot's application files stay intact, and the official client continues to handle its own updates.

## Preview

| Dark · Navigation collapsed | Light · Navigation expanded |
| --- | --- |
| ![Dark theme preview](docs/images/dark.png) | ![Light theme preview](docs/images/light.png) |

The screenshots use sample data.

## Install

Install [Node.js 22 or newer](https://nodejs.org/en/download) and the official OpenBot desktop client first. Use `/Applications/OpenBot.app` on macOS (tested with 0.81.1) or `%LOCALAPPDATA%\Programs\OpenBot\OpenBot.exe` on Windows (tested with 0.81.3). The shared theme disables historical step-entry replay when switching bots.

Paste the command for your platform to download and install the theme.

**macOS · Terminal**

```sh
(set -o pipefail; curl -fsSL https://raw.githubusercontent.com/chikacya/openbot-theme/main/install.sh | bash)
```

**Windows · PowerShell**

```powershell
& ([scriptblock]::Create((Invoke-RestMethod 'https://raw.githubusercontent.com/chikacya/openbot-theme/main/install.ps1' -ErrorAction Stop)))
```

The command downloads the latest theme from GitHub, registers a background service for your user account, and removes the temporary files. Run it again to update the theme. OpenBot updates may change the UI and require a theme update.

For manual installation, [download the ZIP](https://github.com/chikacya/openbot-theme/archive/refs/heads/main.zip), extract it, and run `node setup.mjs` in the extracted folder.

## Start OpenBot on macOS

If OpenBot was already open during installation, quit it fully with **⌘Q**. Reopen it from the original **OpenBot** icon in Applications or the Dock. The first launch may briefly reopen the window while the theme loads. Use the same icon for subsequent launches.

## Start OpenBot on Windows

If OpenBot was already running during installation, quit it from its system tray menu. Open it again from the original **OpenBot** shortcut in Start or on the desktop.

If **Keep running in background** is enabled, or OpenBot stays unthemed after a full quit and restart, exit it from the system tray and run:

```powershell
node "$env:APPDATA\OpenBot Skin\openbot-skin-windows.mjs" launch
```

With that setting enabled, reopening the same session from the tray keeps the theme active. The Windows updater starts a new session without the theme's debugging flags. If the theme is missing after an update, quit from the tray and use the command again.

## Verify, update, or uninstall

Set the path to the installed script in your terminal.

**macOS**

```sh
skin="$HOME/Library/Application Support/OpenBot Skin/openbot-skin.mjs"
```

**Windows**

```powershell
$skin = "$env:APPDATA\OpenBot Skin\openbot-skin-windows.mjs"
```

Then run the command you need.

| Task | Command |
| --- | --- |
| Check the theme with OpenBot open | `node "$skin" verify` |
| Reload the OpenBot window and check that the theme reapplies | `node "$skin" verify --reload` |
| Update to the latest version | Run the one-line installer again |
| Remove the theme and its login service | `node "$skin" uninstall` |

After uninstalling, if OpenBot is still in the Windows tray, quit it there and relaunch from the original shortcut to close the themed session's debug port.

Logs and installed theme files are under `~/Library/Application Support/OpenBot Skin/` on macOS and `%APPDATA%\OpenBot Skin\` on Windows.

## Development

- [install.sh](install.sh) and [install.ps1](install.ps1) download the theme and run [setup.mjs](setup.mjs), which selects the platform installer.
- [openbot-skin.mjs](openbot-skin.mjs) manages the macOS LaunchAgent and provides shared CDP injection and chat metrics.
- [openbot-skin-windows.mjs](openbot-skin-windows.mjs) manages the Windows scheduled task and launch flow.
- [openbot-grokbot-skin-v4.css](openbot-grokbot-skin-v4.css) is the shared stylesheet.

Run `python3 preview/build.py` to generate static previews in `preview/dist/`. Context usage comes from OpenBot and shows `—` when unavailable. Generation speed is estimated from streamed output and shown as `≈ tok/s`.

The original-icon launch flow was inspired by [Chuanban's Antigravity theme patch](https://github.com/Anarcadia/chuanban-antigravity-theme-patch).
