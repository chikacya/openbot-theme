# OpenBot Theme

[简体中文](README.zh-CN.md)

A third-party theme for [OpenBot](https://github.com/nightly-labs/openbot), inspired by Grok Bot's UI. It adds light and dark styles, collapsible navigation, and a compact chat composer with context usage and estimated generation speed.

The theme loads over the local Chrome DevTools Protocol (CDP). OpenBot's application files stay intact, and the official client continues to handle its own updates.

## Preview

| Dark · Navigation collapsed | Light · Navigation expanded |
| --- | --- |
| ![Dark theme preview](docs/images/dark.png) | ![Light theme preview](docs/images/light.png) |

The screenshots use sample data.

## Install

1. Install [Node.js 22 or newer](https://nodejs.org/en/download) and the official OpenBot desktop client. Use the standard install location for your system.

   | Platform | OpenBot location | Tested OpenBot version |
   | --- | --- | --- |
   | macOS | `/Applications/OpenBot.app` | 0.81.1 |
   | Windows | `%LOCALAPPDATA%\Programs\OpenBot\OpenBot.exe` | 0.81.2 |

2. [Download the theme ZIP](https://github.com/chikacya/openbot-theme/archive/refs/heads/main.zip) and extract it.
3. Open **Terminal** on macOS or **PowerShell** on Windows. Use `cd` to enter the extracted `openbot-theme-main` folder, then run this one-command installer:

   ```sh
   node setup.mjs
   ```

The script selects the installer for your system and registers a background service for your user account. OpenBot updates may change the UI and require a theme update.

## Start OpenBot on macOS

If OpenBot was already open during installation, quit it fully with **⌘Q**. Reopen it from the original **OpenBot** icon in Applications or the Dock. The first launch may briefly reopen the window while the theme loads. Use the same icon for subsequent launches.

## Start OpenBot on Windows

If OpenBot was already running during installation, quit it from its system tray menu. Open it again from the original **OpenBot** shortcut in Start or on the desktop.

If **Keep running in background** is enabled, or OpenBot stays unthemed after a full quit and restart, exit it from the system tray and run this from the theme folder:

```powershell
node setup.mjs launch
```

With that setting enabled, reopening a themed session from the tray keeps the theme active. Use the command again after fully quitting OpenBot.

## Verify, update, or uninstall

Run these commands from the theme folder.

| Task | Command |
| --- | --- |
| Check the theme with OpenBot open | `node setup.mjs verify` |
| Reload the OpenBot window and check that the theme reapplies | `node setup.mjs verify --reload` |
| Reinstall from updated files | `node setup.mjs update` |
| Remove the theme and its login service | `node setup.mjs uninstall` |

To update, extract the latest ZIP or run `git pull` in your clone before running the update command. After uninstalling, if OpenBot is still in the Windows tray, quit it there and relaunch from the original shortcut to close the themed session's debug port.

Logs and installed theme files are under `~/Library/Application Support/OpenBot Skin/` on macOS and `%APPDATA%\OpenBot Skin\` on Windows.

## Development

- [setup.mjs](setup.mjs) selects the platform installer.
- [openbot-skin.mjs](openbot-skin.mjs) manages the macOS LaunchAgent and provides shared CDP injection and chat metrics.
- [openbot-skin-windows.mjs](openbot-skin-windows.mjs) manages the Windows scheduled task and launch flow.
- [openbot-grokbot-skin-v4.css](openbot-grokbot-skin-v4.css) is the shared stylesheet.

Run `python3 preview/build.py` to generate static previews in `preview/dist/`. Context usage comes from OpenBot and shows `—` when unavailable. Generation speed is estimated from streamed output and shown as `≈ tok/s`.

The original-icon launch flow was inspired by [Chuanban's Antigravity theme patch](https://github.com/Anarcadia/chuanban-antigravity-theme-patch).
