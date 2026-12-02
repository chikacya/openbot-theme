#!/usr/bin/env node
import { execFile, spawn } from "node:child_process";
import { watch } from "node:fs";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { constants, setPriority } from "node:os";
import { basename, dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { connect, fetchJson, installRule, mainPage, removeRule, styleId } from "./openbot-skin.mjs";

const exec = promisify(execFile);
const source = dirname(fileURLToPath(import.meta.url));
const entry = "openbot-skin-windows.mjs";
const cssName = "openbot-grokbot-skin-v4.css";
const files = [entry, "openbot-skin.mjs", cssName];
const app = join(process.env.LOCALAPPDATA, "Programs", "OpenBot", "OpenBot.exe");
const portFile = join(process.env.APPDATA, "OpenBot", "DevToolsActivePort");
const behaviorFile = join(dirname(portFile), "openbot-app-behavior-preference-v1.json");
const root = join(process.env.APPDATA, "OpenBot Skin");
const lock = join(root, "injector.pid");
const stopFile = join(root, "stop");
const readyFile = join(root, "ready");
const log = join(root, "injector.log");
const system32 = join(process.env.SystemRoot, "System32");
const power = join(system32, "WindowsPowerShell", "v1.0", "powershell.exe");
const marker = "--openbot-v4-skin";
const debugArgs = [
  "--remote-debugging-port=0",
  "--remote-debugging-address=127.0.0.1",
  marker,
];
const description = "OpenBot Theme Windows V4 injector";
const quote = value => "'" + value.replaceAll("'", "''") + "'";
let lastReport = "";
let lastReportAt = 0;

// The injector must never compete with OpenBot's renderer for the CPU, and a
// repeating message must not keep growing the redirected log file.
function report(message) {
  const now = Date.now();
  if (message === lastReport && now - lastReportAt < 60000) return;
  lastReport = message;
  lastReportAt = now;
  console.error(message);
}

function lowerPriority(pid) {
  try {
    if (pid) setPriority(pid, constants.priority.PRIORITY_BELOW_NORMAL);
    else setPriority(constants.priority.PRIORITY_BELOW_NORMAL);
  } catch { /* Priority is only a hint. */ }
}

// One long-lived PowerShell process turns process starts into events, so the
// daemon never has to spawn a shell or query WMI in the idle path.
function watchProcesses({ signal, ready, exit }) {
  const script = [
    "$ErrorActionPreference='SilentlyContinue'",
    "$parent='" + process.pid + "'",
    "$source='openbotSkinWatch'",
    "$query=\"SELECT * FROM __InstanceCreationEvent WITHIN 1 WHERE TargetInstance ISA 'Win32_Process' AND TargetInstance.Name='OpenBot.exe'\"",
    "Register-CimIndicationEvent -Query $query -SourceIdentifier $source | Out-Null",
    "if (Get-EventSubscriber -SourceIdentifier $source) {",
    "  [Console]::Out.WriteLine('READY')",
    "  while ($true) {",
    "    if (-not (Get-Process -Id $parent -ErrorAction SilentlyContinue)) { exit }",
    "    if (Wait-Event -SourceIdentifier $source -Timeout 60) {",
    "      Remove-Event -SourceIdentifier $source",
    "      [Console]::Out.WriteLine('START')",
    "    }",
    "  }",
    "} else {",
    "  [Console]::Out.WriteLine('POLL')",
    "  $last=''",
    "  while ($true) {",
    "    if (-not (Get-Process -Id $parent -ErrorAction SilentlyContinue)) { exit }",
    "    $ids=((Get-Process -Name OpenBot -ErrorAction SilentlyContinue | Sort-Object Id | ForEach-Object { $_.Id }) -join ',')",
    "    if ($ids -ne $last) { $last=$ids; [Console]::Out.WriteLine('START') }",
    "    Start-Sleep -Milliseconds 750",
    "  }",
    "}",
  ].join("\n");
  const child = spawn(power, ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden",
    "-EncodedCommand", Buffer.from(script, "utf16le").toString("base64")], {
    stdio: ["ignore", "pipe", "ignore"], windowsHide: true,
  });
  child.on("error", () => {});
  child.on("close", exit);
  if (child.pid) lowerPriority(child.pid);
  if (child.stdout) {
    let buffer = "";
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", chunk => {
      buffer += chunk;
      let index;
      while ((index = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, index).trim();
        buffer = buffer.slice(index + 1);
        if (line === "READY" || line === "POLL") ready();
        else if (line === "START") signal();
      }
    });
  }
  return child;
}

async function ps(script) {
  const encoded = Buffer.from("$ErrorActionPreference='Stop'; " + script, "utf16le").toString("base64");
  const { stdout } = await exec(power, ["-NoProfile", "-NonInteractive", "-EncodedCommand", encoded], {
    timeout: 10000, windowsHide: true,
  });
  return stdout.trim();
}

async function running() {
  const output = await ps(
    "$session=(Get-Process -Id $PID).SessionId; " +
    "$p=Get-CimInstance Win32_Process -Filter \"Name='OpenBot.exe' AND SessionId=$session\" | " +
    "Where-Object { $_.ExecutablePath -eq " + quote(app) + " -and $_.CommandLine -and $_.CommandLine -notmatch '\\s--type=' }; " +
    "$p | ForEach-Object { $q=Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue; " +
    "@{pid=$_.ProcessId; age=((Get-Date)-$_.CreationDate).TotalMilliseconds; " +
    "command=$_.CommandLine; visible=([bool]($q -and $q.MainWindowHandle))} } | ConvertTo-Json -Compress"
  );
  if (!output) return [];
  const values = JSON.parse(output);
  return (Array.isArray(values) ? values : [values]).map(data => {
    const args = data.command.replace(/^(?:"[^"]+"|\S+)\s*/, "").trim();
    return {
      pid: data.pid, age: data.age, visible: data.visible, args,
      managed: args.split(/\s+/).includes(marker),
      debugging: /(?:^|\s)--remote-debugging-port(?:=|\s)/.test(args),
    };
  });
}

function alive(pid) {
  if (!Number.isSafeInteger(pid) || pid < 1) return false;
  try { process.kill(pid, 0); return true; }
  catch (error) { return error.code === "EPERM"; }
}

async function readOptional(path) {
  return readFile(path, "utf8").catch(error => {
    if (error.code === "ENOENT") return "";
    throw error;
  });
}

async function discover(processes) {
  const [portText, browserPath] = (await readOptional(portFile)).trim().split(/\r?\n/);
  const port = Number(portText);
  if (!/^\d{1,5}$/.test(portText) || port < 1024 || port > 65535 ||
      !/^\/devtools\/browser\/[a-f0-9-]+$/i.test(browserPath ?? "")) return null;
  const { stdout } = await exec(join(system32, "netstat.exe"), ["-ano", "-p", "tcp"], { timeout: 3000, windowsHide: true });
  const listeners = stdout.split(/\r?\n/).map(line => line.trim().split(/\s+/)).filter(fields =>
    fields[0] === "TCP" && fields[1]?.endsWith(":" + port) && fields[2] === "0.0.0.0:0");
  if (listeners.length !== 1 || listeners[0][1] !== "127.0.0.1:" + port) return null;
  const pid = Number(listeners[0].at(-1));
  const owner = processes.find(candidate => candidate.pid === pid && candidate.debugging);
  if (!owner) return null;
  try {
    const metadata = await fetchJson(port, "/json/version");
    const url = new URL(metadata.webSocketDebuggerUrl);
    if (url.protocol === "ws:" && url.host === "127.0.0.1:" + port && url.pathname === browserPath) {
      return { port, pid, browserPath };
    }
  } catch { /* OpenBot may be starting or stopping. */ }
  return null;
}

async function launch(args = []) {
  const child = spawn(app, args, { cwd: dirname(app), detached: true, stdio: "ignore" });
  await new Promise((resolve, reject) => {
    child.once("spawn", resolve);
    child.once("error", reject);
  });
  child.unref();
}

async function requestClose(pid) {
  return (await ps(
    "$p=Get-Process -Id " + pid + " -ErrorAction SilentlyContinue; " +
    "if($p -and $p.Path -eq " + quote(app) + "){$p.CloseMainWindow()}"
  )) === "True";
}

async function handoff(candidate, shouldStop) {
  let background = false;
  try {
    background = JSON.parse(await readOptional(behaviorFile)).keepRunningInBackground === true;
  } catch { /* A missing or partial preference file keeps the default flow. */ }
  if (background) {
    const reason = candidate.args === "--updated" ? "The OpenBot updater relaunched without CDP." : "OpenBot keeps running in the tray.";
    console.log(reason + " Quit OpenBot from the tray and run the themed launch command.");
    return;
  }
  if (await shouldStop() || !await requestClose(candidate.pid)) return;
  for (let attempt = 0; attempt < 60 && alive(candidate.pid); attempt++) await sleep(250);
  const processes = await running();
  if (processes.length) {
    const previous = processes.find(current => current.pid === candidate.pid);
    if (previous && !previous.visible) await launch();
    console.log("OpenBot kept running after a normal close request.");
    return;
  }
  const args = candidate.args === "--updated" ? ["--updated"] : [];
  try {
    await launch(await shouldStop() ? args : [...debugArgs, ...args]);
  } catch (error) {
    await launch(args);
    throw error;
  }
}

async function readCss(path) {
  const info = await stat(path);
  if (!info.isFile() || info.size < 1 || info.size > 256 * 1024) throw new Error("Invalid V4 stylesheet.");
  return readFile(path, "utf8");
}

async function syncWindows(endpoint, sessions, css, signal) {
  const targets = (await fetchJson(endpoint.port, "/json/list")).filter(mainPage);
  const ids = new Set(targets.map(target => target.id));
  for (const [id, { session }] of sessions) {
    if (!ids.has(id) || session.socket.readyState !== WebSocket.OPEN) {
      session.socket.close();
      sessions.delete(id);
    }
  }
  for (const target of targets) {
    if (sessions.has(target.id)) continue;
    let session;
    try {
      session = await connect(endpoint.port, target.id);
      await installRule(session, css);
      sessions.set(target.id, { session });
      session.socket.addEventListener("close", () => {
        const attached = sessions.get(target.id);
        if (attached?.session === session) sessions.delete(target.id);
        signal();
      }, { once: true });
      console.log("Theme attached to OpenBot " + endpoint.pid);
    } catch (error) {
      session?.socket.close();
      report(error.message);
    }
  }
}

async function injectorPid() {
  const pid = Number(await readOptional(lock));
  return alive(pid) ? pid : null;
}

async function runDaemon() {
  const installed = await readOptional(join(root, entry));
  if (!installed || source.toLowerCase() !== root.toLowerCase()) throw new Error("Run install to start the Windows injector.");
  try {
    await writeFile(lock, String(process.pid), { flag: "wx" });
  } catch (error) {
    if (error.code === "EEXIST") return;
    throw error;
  }
  // Holding the lock means any stop request in the directory is stale.
  await rm(stopFile, { force: true });
  lowerPriority();
  const sessions = new Map();
  let endpoint = null;
  let pending = null;
  let stopped = false;
  let signalled = false;
  let wake;
  const pause = ms => new Promise(resolve => {
    const timer = setTimeout(finish, ms);
    function finish() {
      clearTimeout(timer);
      if (wake === finish) wake = undefined;
      resolve();
    }
    wake = finish;
  });
  const signal = () => { signalled = true; wake?.(); };
  const shouldStop = async () => stopped || Boolean(await readOptional(stopFile));
  const stop = () => { stopped = true; signal(); };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  let watcher;
  let watcherReady = false;
  let watcherDelay = 2000;
  let watcherTimer;
  let wantWatcher = false;
  // The subscription only matters while OpenBot is missing or undebugged, so it
  // is torn down as soon as a themed session is attached.
  const startWatcher = () => {
    wantWatcher = true;
    if (watcher || watcherTimer) return;
    try {
      watcher = watchProcesses({
        signal,
        ready: () => { watcherReady = true; watcherDelay = 2000; },
        exit: () => {
          watcher = undefined;
          watcherReady = false;
          if (wantWatcher) watcherTimer ??= setTimeout(() => { watcherTimer = undefined; startWatcher(); }, watcherDelay);
        },
      });
    } catch { /* The loop falls back to timed polling. */ }
    watcherDelay = Math.min(watcherDelay * 2, 30000);
  };
  const stopWatcher = () => {
    wantWatcher = false;
    if (watcherTimer) clearTimeout(watcherTimer);
    watcherTimer = undefined;
    watcher?.kill();
    watcher = undefined;
    watcherReady = false;
  };
  let directory;
  try {
    directory = watch(root, (_event, filename) => { if (!filename || filename === "stop") signal(); });
    directory.on("error", () => {});
  } catch { /* The stop file is still read on every pass. */ }
  try {
    let css;
    for (let attempt = 0; !css; attempt++) {
      try { css = await readCss(join(root, cssName)); }
      catch (error) {
        if (attempt >= 4) throw error;
        await sleep(1000);
      }
    }
    let known = new Set((await running()).map(candidate => candidate.pid));
    await writeFile(readyFile, String(process.pid));
    const cycle = async () => {
      if (endpoint && alive(endpoint.pid) && [...sessions.values()].some(
        ({ session }) => session.socket.readyState === WebSocket.OPEN,
      )) {
        // The page listener remounts on navigation and a closed socket wakes
        // this loop, so a connected session needs no work here at all.
        stopWatcher();
        return 15000;
      }
      startWatcher();
      const processes = await running();
      if (pending && !processes.some(current => current.pid === pending &&
          current.age < (current.args === "--updated" ? 30000 : 12000))) pending = null;
      let delay = 15000;
      if (processes.length === 1) {
        const current = processes[0];
        const updated = current.args === "--updated";
        if (!known.has(current.pid) && !current.debugging &&
            ((current.args === "" && current.age < 6000) || (updated && current.age < 30000))) {
          pending = current.pid;
        }
        known = new Set([current.pid]);
        if (pending === current.pid) {
          if (current.visible) {
            pending = null;
            await handoff(current, shouldStop);
          } else {
            // A cold launch has no window yet; keep watching until it appears.
            delay = 700;
          }
        }
      } else if (!processes.length) {
        known.clear();
      }
      const debugging = processes.some(candidate => candidate.debugging);
      const next = debugging ? await discover(processes) : null;
      // A missed discovery is transient while the same OpenBot process is alive.
      // Disconnect obsolete sessions without removing styles from an active renderer.
      if (endpoint && (next ? next.browserPath !== endpoint.browserPath || next.pid !== endpoint.pid : !alive(endpoint.pid))) {
        for (const { session } of sessions.values()) session.socket.close();
        sessions.clear();
        endpoint = null;
      }
      if (next) {
        endpoint = next;
        await syncWindows(endpoint, sessions, css, signal);
        return 15000;
      }
      // OpenBot holds a debug port the browser has not published yet.
      if (debugging) return 1200;
      return watcherReady ? delay : Math.min(delay, 1500);
    };
    while (!await shouldStop()) {
      signalled = false;
      try {
        const delay = await cycle();
        if (!signalled) await pause(delay);
      } catch (error) {
        report(error.message);
        if (!signalled) await pause(3000);
      }
    }
    stopped = true;
  } finally {
    stopWatcher();
    directory?.close();
    await Promise.allSettled([...sessions.values()].map(({ session }) => removeRule(session)));
    await rm(readyFile, { force: true });
    await rm(lock, { force: true });
    // A stray timer or watcher handle must never leave an unregistered daemon
    // behind: the stop handshake relies on this process actually exiting.
    process.exit(0);
  }
}

const taskLookup = "$sid=[System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value; " +
  "$name='OpenBot Skin V4 '+$sid; $task=Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue; " +
  "if($task -and $task.Description -ne " + quote(description) + "){throw 'The task name belongs to another program.'}; ";

async function registerTask() {
  // Wait for Node itself so an OpenBot window launched by the injector can outlive a refresh.
  const command = "$child=Start-Process -FilePath " + quote(process.execPath) +
    " -ArgumentList " + quote('"' + join(root, entry) + '" daemon') +
    " -WindowStyle Hidden -WorkingDirectory " + quote(root) +
    " -RedirectStandardOutput " + quote(log) +
    " -RedirectStandardError " + quote(join(root, "injector-error.log")) +
    " -PassThru; $child.WaitForExit(); exit $child.ExitCode";
  const encoded = Buffer.from(command, "utf16le").toString("base64");
  await ps(taskLookup +
    "$action=New-ScheduledTaskAction -Execute " + quote(power) + " -Argument " +
    quote("-NoProfile -NonInteractive -WindowStyle Hidden -EncodedCommand " + encoded) + "; " +
    "$trigger=New-ScheduledTaskTrigger -AtLogOn -User $sid; " +
    "$principal=New-ScheduledTaskPrincipal -UserId $sid -LogonType Interactive -RunLevel Limited; " +
    "$settings=New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero) " +
    "-AllowStartIfOnBatteries -DontStopIfGoingOnBatteries " +
    "-RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1); " +
    "Register-ScheduledTask -TaskName $name -Description " + quote(description) +
    " -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null");
}

async function stopDaemon() {
  const pid = await injectorPid();
  if (pid) {
    await writeFile(stopFile, "stop");
    for (let attempt = 0; attempt < 100 && await injectorPid(); attempt++) await sleep(250);
    if (await injectorPid()) throw new Error("Windows injector is still stopping.");
    // The stop file is advisory. A daemon that lost its lock is finished from
    // the outside so the next start can never be blocked by a stray process.
    for (let attempt = 0; attempt < 20 && alive(pid); attempt++) await sleep(250);
    if (alive(pid)) {
      await ps("Stop-Process -Id " + pid + " -Force -ErrorAction SilentlyContinue");
      for (let attempt = 0; attempt < 20 && alive(pid); attempt++) await sleep(250);
    }
  }
  await rm(lock, { force: true });
  await rm(readyFile, { force: true });
  await rm(stopFile, { force: true });
}

async function startDaemon() {
  for (let attempt = 0; attempt < 25; attempt++) {
    const state = await ps(taskLookup +
      "if(-not $task){throw 'Install the Windows skin first.'}; " +
      "if($task.State -ne 'Running'){Start-ScheduledTask -InputObject $task; 'started'}");
    if (state === "started") break;
    if (await injectorPid()) break;
    await sleep(200);
  }
  for (let attempt = 0; attempt < 60; attempt++) {
    const pid = await injectorPid();
    if (pid && Number(await readOptional(readyFile)) === pid) return;
    await sleep(200);
  }
  throw new Error("The Windows injector did not start. Check " + join(root, "injector-error.log"));
}

async function copyPayload() {
  await readCss(join(source, cssName));
  let changed = false;
  for (const file of files) {
    const from = join(source, file);
    const to = join(root, file);
    if (from.toLowerCase() === to.toLowerCase()) continue;
    const content = await readFile(from, "utf8");
    if (await readOptional(to) === content) continue;
    const temp = to + "." + process.pid + ".tmp";
    try {
      await writeFile(temp, content);
      await rename(temp, to);
    } finally {
      await rm(temp, { force: true });
    }
    changed = true;
  }
  return changed;
}

async function install(refresh = false) {
  await stat(app);
  if (refresh) await ps(taskLookup + "if(-not $task){throw 'Install the Windows skin first.'}");
  await mkdir(root, { recursive: true });
  const changed = await copyPayload();
  await registerTask();
  // Restarting the injector drops the CDP sessions, so an update with the same
  // payload keeps the current theme untouched.
  if (!changed && await injectorPid()) {
    console.log("Windows skin is already up to date.");
    return;
  }
  await stopDaemon();
  await startDaemon();
  console.log(refresh ? "Windows skin refreshed." : "Windows skin installed. Open OpenBot normally on the next launch.");
}

async function launchThemed() {
  if (!await injectorPid()) throw new Error("Install the Windows skin before launching.");
  if ((await running()).length) throw new Error("Quit OpenBot from its tray menu first, then run launch again.");
  await launch(debugArgs);
}

async function inspectStyle(session, markerToCheck) {
  const { result, exceptionDetails } = await session.call("Runtime.evaluate", {
    expression: "(() => {" +
      "const style=document.getElementById(" + JSON.stringify(styleId) + ");" +
      "const rail=document.querySelector('.window-rail');" +
      "const composer=document.querySelector('.conversation-panel .composer');" +
      "return {rules:style?.sheet?.cssRules.length || 0,rail:rail && getComputedStyle(rail).position," +
      "radius:composer && getComputedStyle(composer).borderRadius," +
      "reloaded:window.__openbotV4Verify !== " + JSON.stringify(markerToCheck) + "};})()",
    returnByValue: true,
  });
  if (exceptionDetails) throw new Error("Could not inspect the OpenBot stylesheet.");
  return result.value;
}

async function verify(reload) {
  const processes = await running();
  const endpoint = await discover(processes);
  if (!endpoint && processes.some(candidate => !candidate.debugging && candidate.args === "--updated")) {
    throw new Error("The OpenBot updater relaunched without CDP. Quit OpenBot from the tray and run the Windows skin launch command.");
  }
  if (!endpoint) throw new Error("No OpenBot loopback CDP session.");
  const target = (await fetchJson(endpoint.port, "/json/list")).find(mainPage);
  if (!target) throw new Error("OpenBot main window is still loading.");
  const session = await connect(endpoint.port, target.id);
  try {
    const reloadMarker = String(Date.now());
    if (reload) {
      await session.call("Runtime.evaluate", {
        expression: "window.__openbotV4Verify = " + JSON.stringify(reloadMarker),
      });
      await session.call("Page.reload");
    }
    let result;
    for (let attempt = 0; attempt < (reload ? 40 : 1); attempt++) {
      result = await inspectStyle(session, reloadMarker).catch(error => {
        if (!reload) throw error;
      });
      if (result?.rules && result.reloaded) break;
      if (reload) await sleep(200);
    }
    if (!result?.rules || !result.reloaded) throw new Error("OpenBot main window does not have the V4 stylesheet.");
    const { rules, rail, radius } = result;
    console.log(JSON.stringify({ rules, rail, radius }));
  } finally {
    session.socket.close();
  }
}

async function uninstall() {
  await ps(taskLookup + "if($task){Disable-ScheduledTask -InputObject $task | Out-Null}");
  await stopDaemon();
  await ps(taskLookup + "if($task){Unregister-ScheduledTask -InputObject $task -Confirm:$false}");
  for (const file of [...files, basename(log), "injector-error.log"]) {
    await rm(join(root, file), { force: true });
  }
  const current = (await running()).find(candidate => candidate.managed);
  if (current) {
    if (await requestClose(current.pid)) {
      for (let attempt = 0; attempt < 60 && alive(current.pid); attempt++) await sleep(250);
      if (!(await running()).length) await launch();
    }
    if (alive(current.pid)) {
      if ((await running()).some(candidate => candidate.pid === current.pid && !candidate.visible)) await launch();
      console.log("Exit OpenBot normally to close this themed launch's debug port.");
    }
  }
  console.log("Windows skin uninstalled.");
}

try {
  if (process.platform !== "win32" || Number(process.versions.node.split(".")[0]) < 22) {
    throw new Error("Requires Windows and Node.js 22 or newer.");
  }
  switch (process.argv[2]) {
    case "install": await install(); break;
    case "daemon": await runDaemon(); break;
    case "launch": await launchThemed(); break;
    case "verify": await verify(process.argv.includes("--reload")); break;
    case "refresh": await install(true); break;
    case "uninstall": await uninstall(); break;
    default: console.log("Usage: node openbot-skin-windows.mjs install | launch | verify [--reload] | refresh | uninstall");
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
