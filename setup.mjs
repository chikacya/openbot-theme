#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const [command = "install", ...options] = process.argv.slice(2);
const hasWindowsLaunch = process.platform === "win32";

function showUsage() {
  console.log("Usage: node setup.mjs [install | verify [--reload] | update | uninstall" +
    (hasWindowsLaunch ? " | launch" : "") + "]");
  console.log("Running without a command installs the theme.");
}

function main() {
  if (command === "--help" || command === "-h") {
    showUsage();
    return;
  }
  if (process.platform !== "darwin" && !hasWindowsLaunch) {
    throw new Error("OpenBot Theme supports macOS and Windows.");
  }
  if (Number(process.versions.node.split(".")[0]) < 22) {
    throw new Error("OpenBot Theme requires Node.js 22 or newer.");
  }

  const commands = new Set(["install", "verify", "update", "uninstall"]);
  if (hasWindowsLaunch) commands.add("launch");
  const hasValidOptions = options.length === 0 ||
    (command === "verify" && options.length === 1 && options[0] === "--reload");
  if (!commands.has(command) || !hasValidOptions) {
    showUsage();
    throw new Error("Invalid command or options.");
  }

  const entry = hasWindowsLaunch ? "./openbot-skin-windows.mjs" : "./openbot-skin.mjs";
  const action = command === "update" ? "install" : command;
  const { error, status, signal } = spawnSync(process.execPath, [
    fileURLToPath(new URL(entry, import.meta.url)), action, ...options,
  ], { stdio: "inherit" });
  if (error) throw error;
  if (signal) throw new Error("Installer interrupted by " + signal + ".");
  process.exitCode = status ?? 1;
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
