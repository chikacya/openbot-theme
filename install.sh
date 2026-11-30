#!/usr/bin/env bash
set -euo pipefail

install_theme() (
  if [[ "$(uname -s)" != Darwin ]]; then
    echo "Use the macOS installer on macOS, or install.ps1 on Windows." >&2
    return 1
  fi
  if ! command -v node >/dev/null || ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)'; then
    echo "Install Node.js 22 or newer from https://nodejs.org/ and run this command again." >&2
    return 1
  fi
  if [[ ! -x /Applications/OpenBot.app/Contents/MacOS/OpenBot ]]; then
    echo "Install OpenBot in /Applications before installing the theme." >&2
    return 1
  fi

  work="$(mktemp -d "${TMPDIR:-/tmp}/openbot-theme.XXXXXXXX")"
  trap 'rm -rf -- "$work"' EXIT
  curl -fsSL 'https://github.com/chikacya/openbot-theme/archive/refs/heads/main.zip' -o "$work/theme.zip"
  ditto -x -k "$work/theme.zip" "$work"
  node "$work/openbot-theme-main/setup.mjs" install
)

install_theme
