#!/usr/bin/env node
import { execFile } from "node:child_process";
import { watch } from "node:fs";
import { copyFile, mkdir, open, readFile, readlink, realpath, rename, rm, stat, unlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const exec = promisify(execFile);
const home = homedir();
const source = dirname(fileURLToPath(import.meta.url));
const app = "/Applications/OpenBot.app";
const binary = join(app, "Contents/MacOS/OpenBot");
const root = join(home, "Library/Application Support/OpenBot Skin");
const icon = join(home, "Applications/OpenBot V4.app");
const userData = join(home, "Library/Application Support/OpenBot");
const portFile = join(userData, "DevToolsActivePort");
const singletonLock = "SingletonLock";
const label = "local.openbot.v4-skin";
const launchAgents = join(home, "Library/LaunchAgents");
const serviceFile = join(launchAgents, label + ".plist");
const domain = "gui/" + process.getuid?.();
const service = domain + "/" + label;
const installedScript = join(root, "openbot-skin.mjs");
const logFile = join(root, "injector.log");
const lockPath = join(root, "injector.pid");
const stopPath = join(root, "stop");
const styleId = "openbot-v4-sidecar";
const bundleId = "local.openbot.v4-sidecar";
const cssName = "openbot-grokbot-skin-v4.css";
const quitAppleScript = 'if application id "app.openbot.desktop" is running then tell application id "app.openbot.desktop" to quit';
const limit = 256 * 1024;

function alive(pid) {
  if (!Number.isSafeInteger(pid) || pid < 1) return false;
  try { process.kill(pid, 0); return true; }
  catch (error) { return error.code === "EPERM"; }
}

async function running() {
  try {
    const { stdout } = await exec("/usr/bin/pgrep", ["-x", "OpenBot"]);
    return stdout.trim().split(/\s+/).map(Number);
  } catch (error) {
    if (error.code === 1) return [];
    throw error;
  }
}

async function stopApp() {
  await exec("/usr/bin/osascript", ["-e", quitAppleScript], { timeout: 12000 });
  for (let attempt = 0; attempt < 45; attempt++) {
    if (!(await running()).length) return;
    await sleep(200);
  }
  throw new Error("OpenBot is still running. The injector left it open.");
}

async function fetchJson(port, path) {
  const response = await fetch(`http://127.0.0.1:${port}${path}`, {
    redirect: "error", signal: AbortSignal.timeout(700),
  });
  if (!response.ok) throw new Error("CDP HTTP " + response.status);
  return response.json();
}

async function discover() {
  const raw = await readFile(portFile, "utf8").catch(error => {
    if (error.code === "ENOENT") return "";
    throw error;
  });
  const [port, browserPath] = raw.trim().split("\n");
  if (!/^\d{1,5}$/.test(port) || +port < 1024 || +port > 65535 ||
    !/^\/devtools\/browser\/[0-9a-f-]+$/.test(browserPath ?? "")) return null;
  try {
    const { stdout } = await exec("/usr/sbin/lsof", ["-nP", "-a", "-iTCP:" + port, "-sTCP:LISTEN", "-FpFn"]);
    const listening = stdout.trim().split("\n");
    // Accept a loopback-only listener owned by the installed OpenBot.
    const pid = Number(listening[0]?.slice(1));
    const addresses = listening.filter(line => line.startsWith("n"));
    if (listening.filter(line => line.startsWith("p")).length !== 1 ||
      !addresses.length || addresses.some(line => line !== "n127.0.0.1:" + port && line !== "n[::1]:" + port)) return null;
    const { stdout: owner } = await exec("/bin/ps", ["-p", String(pid), "-o", "comm="]);
    if (owner.trim() !== binary) return null;
    const metadata = await fetchJson(port, "/json/version");
    if (new URL(metadata.webSocketDebuggerUrl).pathname !== browserPath) return null;
    return { port, pid };
  } catch {
    return null;
  }
}

function mainPage(target) {
  if (target.type !== "page") return false;
  try {
    const url = new URL(target.url);
    return url.protocol === "openbot-app:" && url.host === "app" &&
      url.pathname === "/index.html" && !url.searchParams.has("surface");
  } catch { return false; }
}

async function connect(port, id) {
  if (!/^[A-Fa-f0-9]+$/.test(id)) throw new Error("Unexpected CDP target ID");
  const socket = new WebSocket(`ws://127.0.0.1:${port}/devtools/page/${id}`);
  let nextId = 0;
  const pending = new Map();
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id);
    clearTimeout(request.timer);
    if (message.error) request.reject(new Error(message.error.message));
    else request.resolve(message.result);
  });
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { socket.close(); reject(new Error("CDP connection timed out")); }, 1000);
    socket.addEventListener("open", () => { clearTimeout(timeout); resolve(); }, { once: true });
    socket.addEventListener("error", () => { clearTimeout(timeout); reject(new Error("CDP connection failed")); }, { once: true });
  });
  return {
    socket,
    onLoad: null,
    call(method, params = {}) {
      return new Promise((resolve, reject) => {
        if (socket.readyState !== WebSocket.OPEN) return reject(new Error("CDP disconnected"));
        const id = ++nextId;
        const timer = setTimeout(() => { pending.delete(id); reject(new Error(method + " timed out")); }, 1500);
        pending.set(id, { resolve, reject, timer });
        socket.send(JSON.stringify({ id, method, params }));
      });
    },
  };
}

function attachConversationMetrics(style, updateChrome) {
  const agent = window.openbot?.agent;
  const panes = new Map();
  let serverButton;
  let frame = 0;
  let lastChatAgent, chatEntrance;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const cacheKey = "openbot-skin:conversation-metrics:v1";
  const cacheLimit = 32;
  let history, writeRequest;

  function validUsage(usage) {
    return Number.isFinite(usage?.usedTokens) && usage.usedTokens >= 0 &&
      Number.isFinite(usage.windowTokens) && usage.windowTokens > 0;
  }

  function metricsHistory() {
    if (history) return history;
    history = new Map();
    try {
      const stored = localStorage.getItem(cacheKey);
      if (!stored || stored.length > 16384) return history;
      for (const [key, entry] of JSON.parse(stored).slice(-cacheLimit)) {
        const usage = validUsage(entry?.usage) ? entry.usage : undefined;
        const rate = Number.isFinite(entry?.rate) && entry.rate > 0 ? entry.rate : 0;
        if (usage || rate) history.set(key, { usage, rate });
      }
    } catch {
      // Storage can be disabled. Conversation switching still works in memory.
    }
    return history;
  }

  function flushHistory() {
    if (writeRequest === undefined) return;
    cancelIdleCallback(writeRequest);
    writeRequest = undefined;
    try {
      localStorage.setItem(cacheKey, JSON.stringify([...history]));
    } catch {
      // The current renderer can still use the in-memory values.
    }
  }

  function remember(key, usage, rate) {
    if (!key || (!usage && !rate)) return;
    const cache = metricsHistory();
    const previous = cache.get(key);
    if (previous?.rate === rate && previous?.usage?.usedTokens === usage?.usedTokens &&
        previous?.usage?.windowTokens === usage?.windowTokens && previous?.usage?.estimated === usage?.estimated) return;
    cache.delete(key);
    cache.set(key, { usage, rate });
    if (cache.size > cacheLimit) cache.delete(cache.keys().next().value);
    writeRequest ??= requestIdleCallback(flushHistory);
  }

  function createPane(wrap) {
    const panel = wrap.parentElement;
    let locale, countFormat, zh;
    let selectedAgent, selectedTask, contextButton;
    let selectedThread, selectedUsage, selectedServer, historyKey, cachedUsage;
    let metrics, context, speed;
    let composer, conversation;
    let turnId, eventTime, eventTokens, eventWindow;
    let live = false;
    let lastRate = 0, previousRate = 0;
    let domSample;
    let rateTimer, rateDeadline = Infinity;
    const contextResize = new ResizeObserver(entries => {
      const entry = entries.find(entry => entry.target === contextButton);
      if (entry) reserveContextSpace(entry.borderBoxSize[0].inlineSize);
    });

    function reserveContextSpace(width) {
      metrics?.style.setProperty("--skin-context-reserve", width ? `${Math.ceil(width) + 8}px` : "0px");
    }

    function followContextButton(button) {
      if (contextButton !== button) {
        if (contextButton) {
          delete contextButton.dataset.skinContextCount;
          delete contextButton.dataset.skinContextCached;
        }
        contextResize.disconnect();
        contextButton = button;
        if (button) contextResize.observe(button, { box: "border-box" });
        else reserveContextSpace(0);
      }
    }

    function estimate(text) {
      const cjk = text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu)?.length ?? 0;
      return cjk + (text.length - cjk) / 4;
    }

    function startTurn(id) {
      turnId = id;
      live = true;
      previousRate = lastRate || previousRate;
      lastRate = 0;
      eventTime = eventTokens = 0;
      eventWindow = [];
      domSample = null;
    }

    function saveMetrics() {
      remember(historyKey, validUsage(selectedUsage) ? selectedUsage : cachedUsage, lastRate || previousRate);
    }

    function readContext(snapshot) {
      if (!selectedThread || !selectedAgent) return;
      const states = selectedTask ? snapshot?.threadContextStates : snapshot?.contextStates;
      const nativeUsage = states?.find(state => state.agentId === selectedAgent &&
        state.threadId === selectedThread)?.usage;
      const usage = validUsage(nativeUsage) ? nativeUsage : null;
      const usageChanged = usage?.usedTokens !== selectedUsage?.usedTokens ||
        usage?.windowTokens !== selectedUsage?.windowTokens || Boolean(usage?.estimated) !== Boolean(selectedUsage?.estimated);
      if (usageChanged) {
        selectedUsage = usage ? {
          usedTokens: usage.usedTokens, windowTokens: usage.windowTokens, estimated: Boolean(usage.estimated),
        } : null;
        if (selectedUsage) cachedUsage = selectedUsage;
        if (!document.hidden) renderContext();
      }
      const activeTurn = snapshot?.activeTurns?.find(turn => turn.agentId === selectedAgent &&
        turn.threadId === selectedThread);
      if (activeTurn && activeTurn.turnId !== turnId) {
        startTurn(activeTurn.turnId);
        scheduleRate();
      }
      if (usageChanged && !live) saveMetrics();
    }

    function onAgentEvent(event) {
      if (event.type === "runtime-snapshot") return readContext(event.snapshot);
      const output = event.type === "conversation-delta" || event.type === "agent-task-conversation-delta";
      const turn = event.type === "thread-turn-completed" ? event.turn : event;
      if (!selectedAgent || turn.agentId !== selectedAgent) return;
      const matchesTask = selectedTask && event.taskId === selectedTask;
      if (!matchesTask && (!selectedThread || turn.threadId !== selectedThread)) return;
      if (turn.type === "turn-started") {
        startTurn(turn.turnId);
        scheduleRate();
      }
      if (turn.type === "turn-completed" && turn.turnId === turnId && !turn.continues) {
        live = false;
        saveMetrics();
        scheduleRate();
      }
      if (!output || !turn.delta || typeof turn.delta !== "string") return;
      if (turn.turnId !== turnId) startTurn(turn.turnId);
      live = true;
      const now = performance.now();
      domSample = null;
      eventTime = now;
      eventTokens += estimate(turn.delta);
      eventWindow.push({ time: now, tokens: eventTokens });
      while (eventWindow.length > 1 && now - eventWindow[0].time > 2500) eventWindow.shift();
      const oldest = eventWindow[0];
      if (now - oldest.time >= 250) {
        lastRate = Math.max(1, Math.round((eventTokens - oldest.tokens) * 1000 / (now - oldest.time)));
      }
      scheduleRate();
    }

    function syncConversation(agentId, taskId, server) {
      if (agentId === selectedAgent && taskId === selectedTask && server === selectedServer) return;
      saveMetrics();
      selectedAgent = agentId;
      selectedTask = taskId;
      selectedServer = server;
      selectedThread = null;
      selectedUsage = null;
      cachedUsage = null;
      historyKey = null;
      lastRate = previousRate = 0;
      startTurn(null);
      live = false;
      const selection = conversation = {};
      if (!agentId || !agent) return;

      void (async () => {
        const [row, servers] = await Promise.all([
          taskId
            ? agent.listTasks?.(agentId).then(result => result?.tasks.find(task => task.id === taskId))
            : agent.listAgents?.().then(rows => rows?.find(row => row.id === agentId)),
          window.openbot.servers?.list?.().catch(() => null),
        ]);
        if (conversation !== selection) return;
        selectedThread = row?.threadId;
        const serverId = servers?.find(server => server.active)?.id;
        if (serverId && selectedThread) {
          historyKey = JSON.stringify([serverId, agentId, selectedThread]);
          const cache = metricsHistory();
          const previous = cache.get(historyKey);
          if (previous) {
            cache.delete(historyKey);
            cache.set(historyKey, previous);
            cachedUsage = previous.usage;
            previousRate = previous.rate || 0;
            if (!document.hidden) {
              renderContext();
              renderRateLabel();
            }
          }
        }
        if (taskId && row?.activeTurnId && !turnId) {
          startTurn(row.activeTurnId);
          scheduleRate();
        }
        const snapshot = await agent.getRuntimeSnapshot?.();
        if (conversation === selection && snapshot) readContext(snapshot);
      })().catch(() => {});
    }

    function updateRateFromRenderer(composer, now) {
      if (eventTime) return;
      const scroller = panel.querySelector(composer.matches(".agent-thread-composer")
        ? ":scope > .agent-thread-scroll"
        : ":scope > .conversation-scroll:not(.agent-thread-scroll)");
      const streams = scroller?.querySelectorAll(".message-entry-agent [data-streaming], .message-entry-agent[data-streaming]");
      const stream = streams?.[streams.length - 1];
      const text = stream?.querySelector(".message-markdown") ?? stream;
      if (!text) { domSample = null; return; }
      if (domSample?.element !== text) {
        previousRate = lastRate || previousRate;
        lastRate = 0;
        const content = text.textContent ?? "";
        domSample = { element: text, content, tokens: estimate(content), time: now };
        return;
      }
      if (now - domSample.time >= 650) {
        const content = text.textContent ?? "";
        const tokens = content.startsWith(domSample.content)
          ? domSample.tokens + estimate(content.slice(domSample.content.length))
          : estimate(content);
        const delta = tokens - domSample.tokens;
        if (delta > 0) lastRate = Math.max(1, Math.round(delta * 1000 / (now - domSample.time)));
        domSample = { element: text, content, tokens, time: now };
      }
    }

    function update(nextComposer, agentId, taskId, server) {
      const changed = nextComposer !== composer || agentId !== selectedAgent ||
        taskId !== selectedTask || server !== selectedServer;
      composer = nextComposer;
      syncConversation(agentId, taskId, server);
      const rebuilt = metrics?.nextElementSibling !== composer;
      if (rebuilt) {
        metrics?.remove();
        metrics = document.createElement("div");
        metrics.className = "skin-metrics";
        context = document.createElement("span");
        speed = document.createElement("span");
        metrics.append(context, speed);
        composer.before(metrics);
        // A re-render can replace the metrics node without replacing the native button.
        if (contextButton) {
          contextResize.unobserve(contextButton);
          contextResize.observe(contextButton, { box: "border-box" });
        }
      }
      const language = document.documentElement.lang || undefined;
      const languageChanged = !countFormat || locale !== language;
      if (languageChanged) {
        locale = language;
        countFormat = new Intl.NumberFormat(language, { notation: "compact" });
        zh = language?.startsWith("zh");
      }
      const tip = zh ? "按收到的输出文字估算" : "Estimated from the text received";
      if (speed.title !== tip) speed.title = tip;
      followContextButton(composer.querySelector(".context-meter-trigger"));
      renderContext();
      if (changed || rebuilt) renderRate();
      else if (languageChanged) renderRateLabel();
    }

    function renderContext() {
      if (!metrics) return;
      const current = selectedUsage ?? cachedUsage;
      const used = current?.usedTokens;
      const total = current?.windowTokens;
      const cached = !selectedUsage && validUsage(cachedUsage);
      const label = zh ? "上下文" : "Context";
      const usage = Number.isFinite(used) && total > 0
        ? `${current.estimated ? "≈ " : ""}${countFormat.format(used)} / ${countFormat.format(total)}` : "";
      if (contextButton?.dataset.skinContextCount !== usage && contextButton) {
        if (usage) contextButton.dataset.skinContextCount = usage;
        else if (contextButton.hasAttribute("data-skin-context-count")) delete contextButton.dataset.skinContextCount;
      }
      if (contextButton) {
        if (cached && contextButton.dataset.skinContextCached !== label) contextButton.dataset.skinContextCached = label;
        else if (!cached && contextButton.hasAttribute("data-skin-context-cached")) delete contextButton.dataset.skinContextCached;
      }
      const hidden = Boolean(contextButton);
      if (context.hidden !== hidden) context.hidden = hidden;
      const contextText = `${label} ${usage || "—"}`;
      if (context.textContent !== contextText) context.textContent = contextText;
    }

    function pause() {
      clearTimeout(rateTimer);
      rateDeadline = Infinity;
    }

    // Coalesce token deltas. Idle panes have no timers and never scan message text.
    function scheduleRate(delay = 350) {
      if (!composer || document.hidden) return;
      const deadline = performance.now() + delay;
      if (deadline >= rateDeadline) return;
      clearTimeout(rateTimer);
      rateDeadline = deadline;
      rateTimer = setTimeout(() => {
        rateDeadline = Infinity;
        renderRate();
      }, delay);
    }

    function isReceiving(now) {
      return (live && (!eventTime || now - eventTime < 3500)) || Boolean(domSample);
    }

    function renderRateLabel() {
      const rate = lastRate || previousRate;
      const value = rate > 0
        ? `≈ ${rate} tok/s`
        : "—";
      const rateText = `${zh ? "生成速度" : "Output speed"} ${value}`;
      if (speed.textContent !== rateText) speed.textContent = rateText;
    }

    function renderRate() {
      pause();
      const now = performance.now();
      updateRateFromRenderer(composer, now);
      const receiving = isReceiving(now);
      renderRateLabel();
      if (!receiving) saveMetrics();
      if (domSample) scheduleRate(700);
      else if (receiving && eventTime) scheduleRate(Math.max(1, 3500 - (now - eventTime)));
    }

    return {
      update,
      onAgentEvent,
      pause,
      saveMetrics,
      resume: renderRate,
      streamChanged(scroller) {
        if (scroller.parentElement === panel && !eventTime) scheduleRate();
      },
      dispose() {
        saveMetrics();
        conversation = null;
        pause();
        followContextButton(null);
        metrics?.remove();
      },
    };
  }

  function syncServerName() {
    const button = document.querySelector(".window-rail-server-slot button.window-rail-server");
    const name = document.querySelector(".sidebar .sidebar-server-name[title]")?.title;
    if (button !== serverButton) {
      if (serverButton) delete serverButton.dataset.skinServerName;
      serverButton = button;
    }
    if (!button || button.dataset.skinServerName === name) return;
    if (name) button.dataset.skinServerName = name;
    else delete button.dataset.skinServerName;
  }

  function update() {
    updateChrome();
    syncServerName();
    const server = serverButton?.dataset.skinServerName || serverButton;
    const row = document.querySelector(".sidebar .agent-row-active");
    const pinnedKey = row?.closest("[data-pinned-key]")?.dataset.pinnedKey;
    const agentId = row?.closest("[data-chat-id]")?.dataset.chatId ??
      (pinnedKey?.startsWith("agent:") ? pinnedKey.slice("agent:".length) : undefined);
    const timeline = document.querySelector(
      '.app-frame[data-window-page-kind="agents"] .conversation-panel > .conversation-scroll:not(.conversation-covered)',
    );
    if (agentId && timeline) {
      if (lastChatAgent && lastChatAgent !== agentId && !reducedMotion.matches) {
        chatEntrance?.cancel();
        chatEntrance = timeline.animate([
          { opacity: 0.68, translate: "0 5px" },
          { opacity: 1, translate: "0 0" },
        ], {
          duration: 160,
          easing: "cubic-bezier(0.23, 1, 0.32, 1)",
        });
      }
      lastChatAgent = agentId;
    }
    const wraps = new Set(document.querySelectorAll(
      ".conversation-panel > .composer-wrap:not(.conversation-covered,[inert]), .side-thread-panel > .composer-wrap",
    ));
    for (const [wrap, pane] of panes) {
      if (!wraps.has(wrap)) {
        pane.dispose();
        panes.delete(wrap);
      }
    }
    for (const wrap of wraps) {
      const composer = wrap.querySelector(":scope > .composer");
      if (!composer) continue;
      const panel = wrap.parentElement;
      const taskTab = panel.matches(".side-thread-panel")
        ? panel.closest(".conversation-panel")?.querySelector(".side-panel-thread-tab[data-selected][data-thread-id]")
        : panel.querySelector(".agent-threads-tab[aria-selected=true][data-thread-id]");
      const branch = composer.matches(".agent-thread-composer");
      const taskId = branch ? taskTab?.dataset.threadId : null;
      // A draft or an unidentified branch cannot use the main thread's data.
      const paneAgent = branch ? taskId && agentId : panel.querySelector(".conversation-title") && agentId;
      if (!panes.has(wrap)) panes.set(wrap, createPane(wrap));
      panes.get(wrap).update(composer, paneAgent, taskId, server);
    }
  }

  const unsubscribe = agent?.onEvent?.(event => {
    for (const pane of panes.values()) pane.onAgentEvent(event);
  });
  function requestUpdate() {
    if (frame || document.hidden) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      update();
    });
  }

  // Watch shell changes, ignoring mutations within messages and the editable input.
  const shell = "#root, .app-window, .app-frame, .app-frame-panes, .server-connection-workspace, .server-connection-content, " +
    ".window-rail, .window-rail-group, .window-rail-server-slot, .server-rail-remote-list, " +
    ".server-rail-server-item, .server-rail-tooltip-trigger, " +
    ".sidebar, .sidebar-topbar, .sidebar-tabs-list, .sidebar-tabs-root, .agent-list, .agent-list-content, .sidebar-pinned-list, .sidebar-chat-group, .sidebar-section-body, .agent-row-avatar, " +
    ".conversation-panel, .conversation-header, .conversation-heading-group, .conversation-agent-name, " +
    ".agent-threads-tabs, .side-panel-tabs, .side-thread-panel, .composer-wrap, .composer, " +
    ".composer-toolbar, .composer-primary-actions, .settings-panel, .settings-panel-content, .agent-settings-page, .agent-settings-avatar-picker";
  const observer = new MutationObserver(records => {
    if (document.hidden) return;
    for (const record of records) {
      const target = record.target;
      if (record.type === "childList") {
        // A queued frame already reads the latest shell. Still handle stream starts below.
        if (!frame && target.matches?.(shell)) requestUpdate();
        if (target.matches?.(".conversation-live, .virtual-chat-list, .virtual-chat-row, .message-entry-agent")) {
          for (const node of record.addedNodes) {
            if (!(node instanceof Element) || !node.matches("[data-streaming]") && !node.querySelector("[data-streaming]")) continue;
            const scroller = target.closest(".conversation-scroll, .agent-thread-scroll");
            if (scroller) for (const pane of panes.values()) pane.streamChanged(scroller);
            break;
          }
        }
      } else if (!frame && record.type === "characterData" && target.parentElement?.matches(".conversation-agent-name")) {
        requestUpdate();
      } else if (record.attributeName === "data-streaming") {
        const scroller = target.closest(".conversation-scroll, .agent-thread-scroll");
        if (scroller) for (const pane of panes.values()) pane.streamChanged(scroller);
      } else if (!frame && record.type === "attributes" && target.matches(".agent-row, .agent-threads-tab, .side-panel-thread-tab, .composer-wrap, " +
          ".sidebar-tab, .sidebar-server-name, .window-rail-usage, .window-rail-usage-arc, .server-rail-button, html")) {
        requestUpdate();
      }
    }
  });
  function syncVisibility() {
    if (document.hidden) {
      observer.disconnect();
      cancelAnimationFrame(frame);
      frame = 0;
      chatEntrance?.cancel();
      for (const pane of panes.values()) pane.pause();
    } else {
      observer.observe(document.getElementById("root") ?? document.body, {
        childList: true, characterData: true, subtree: true, attributes: true,
        attributeFilter: ["aria-pressed", "aria-selected", "data-selected", "data-thread-id", "inert",
          "title", "aria-label", "stroke-dasharray", "data-streaming"] });
      observer.observe(document.documentElement, { attributeFilter: ["lang"] });
      update();
      for (const pane of panes.values()) pane.resume();
    }
  }
  function persistMetrics() {
    for (const pane of panes.values()) pane.saveMetrics();
    flushHistory();
  }
  window.addEventListener("pagehide", persistMetrics);
  document.addEventListener("visibilitychange", syncVisibility);
  if (document.body) syncVisibility();
  else document.addEventListener("DOMContentLoaded", syncVisibility, { once: true });
  style.cleanupConversationMetrics = () => {
    window.removeEventListener("pagehide", persistMetrics);
    document.removeEventListener("visibilitychange", syncVisibility);
    document.removeEventListener("DOMContentLoaded", syncVisibility);
    observer.disconnect();
    cancelAnimationFrame(frame);
    chatEntrance?.cancel();
    unsubscribe?.();
    for (const pane of panes.values()) pane.dispose();
    flushHistory();
    if (serverButton) delete serverButton.dataset.skinServerName;
  };
}

function attachFloatingChrome(style) {
  const events = new AbortController();
  const listen = { signal: events.signal };
  const titleSelector = ".conversation-panel > .conversation-header .conversation-title";
  const label = (chinese, english) => document.documentElement.lang.startsWith("zh") ? chinese : english;
  let drawer, sideIdentity, sectionNav, chatFilter;
  let drawerPinned = false;
  const drawerRails = new WeakSet();
  let contextHover, contextTimer, contextAnchor;
  const providerNames = { codex: "ChatGPT", claude: "Claude", gemini: "Gemini", opencode: "OpenCode" };
  const usageLabels = new WeakMap();
  let usageLocale, percentage;

  // Keep OpenBot's live eyes, activity rings and custom images. Only replace
  // the generated fur layer. Message gutters reuse one image per conversation.
  const silhouettes = [
    "M32 1C44 1 44 16 49 18C70 23 65 41 49 45C44 46 43 63 32 63S20 47 15 45C-4 39-4 25 15 19C20 17 20 1 32 1Z",
    "M3 35C2 15 13 4 30 4C50 3 62 16 61 35C60 51 47 61 31 60C14 60 4 51 3 35Z",
    "M5 29C2 16 13 6 25 8C34-2 50 5 51 17C67 22 66 43 54 49C51 62 33 64 25 56C6 62-5 44 5 29Z",
    "M25 5Q32-2 39 5L59 25Q66 32 59 39L39 59Q32 66 25 59L5 39Q-2 32 5 25Z",
    "M32 9C49-6 70 14 56 32C70 50 49 70 32 55C15 70-6 50 8 32C-6 14 15-6 32 9Z",
    "M23 6Q30 1 37 6L55 17Q61 21 59 30L54 51Q53 59 44 60L21 60Q13 59 10 52L4 30Q2 22 9 17Z",
    "M31 1Q37 0 40 13Q57 2 56 18L53 25Q74 32 53 39Q62 61 41 52Q32 74 23 52Q1 62 11 39Q-11 32 11 25Q1 4 23 13Q25 1 31 1Z",
  ];
  const marks = [
    [0, "#2389fc"], [1, "#ffae28"], [2, "#9860ff"], [0, "#2690ff"], [1, "#15c379"],
    [5, "#25bda7"], [6, "#fc6655"], [3, "#ff781e"], [2, "#f3ab23"], [6, "#ed3e92"],
    [3, "#a86bff"], [1, "#19c87d"], [4, "#23bbda"], [4, "#9860ff"],
  ];
  // Match only the face pseudo-elements. An inherited image on the scroll
  // container would force its entire transcript to update on a Bot switch.
  const artwork = document.createElement("style");
  artwork.textContent = marks.map(([shape, color], i) => {
    const image = eyes => {
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path fill="' + color +
        '" d="' + silhouettes[shape] + '"/>' + (eyes ? '<path stroke="#111" stroke-width="6" stroke-linecap="round" d="M25 27v9m14-9v9"/>' : '') + '</svg>';
      return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
    };
    return `.agent-avatar-bloub[data-skin-mark="${i}"] { --skin-body: ${image(false)}; }
      .conversation-scroll[data-skin-face="${i}"] .message-entry-agent::before { --skin-face: ${image(true)}; }`;
  }).join("\n");
  style.after(artwork);
  function paint(element, attr, mark) {
    if (!element || element.dataset[attr] === mark) return;
    if (mark === undefined) delete element.dataset[attr];
    else element.dataset[attr] = mark;
  }
  const generated = ".agent-avatar-bloub[data-avatar=generated]";
  function markFor(row) {
    const key = row?.closest("[data-chat-id]")?.dataset.chatId ??
      row?.closest("[data-pinned-key]")?.dataset.pinnedKey?.replace(/^agent:/, "");
    if (!key) return;
    let hash = 2166136261;
    for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 16777619);
    return String((hash >>> 0) % marks.length);
  }
  function syncMarks(title, picker) {
    const sidebar = document.querySelector(".app-frame > .sidebar");
    // OpenBot keys rows by chat. Only new avatars need a lookup on list updates.
    for (const avatar of sidebar?.querySelectorAll(generated + ":not([data-skin-mark])") ?? []) {
      paint(avatar, "skinMark", markFor(avatar.closest(".agent-row")));
    }
    const selected = sidebar?.querySelector(".agent-row-active " + generated)?.dataset.skinMark;
    const head = title?.querySelector(generated);
    paint(head, "skinMark", selected);
    paint(picker?.querySelector(generated), "skinMark", selected);
    const scroll = title?.closest(".conversation-panel")?.querySelector(":scope > .conversation-scroll");
    paint(scroll, "skinFace", head ? selected : undefined);
  }

  function updateUsage() {
    if (!drawer) return;
    const language = document.documentElement.lang || undefined;
    if (!percentage || usageLocale !== language) {
      usageLocale = language;
      percentage = new Intl.NumberFormat(language, { style: "percent", maximumFractionDigits: 0 });
    }
    for (const button of drawer.parentElement.querySelectorAll(".window-rail-usage:not(.window-rail-usage-more)")) {
      const usageLabel = button.getAttribute("aria-label");
      const cacheKey = usageLabel?.includes("%") ? [language, usageLabel].join("\n") : null;
      if (cacheKey && usageLabels.get(button) === cacheKey) continue;
      if (cacheKey) usageLabels.set(button, cacheKey);
      const provider = button.dataset.provider ?? button.querySelector(".window-rail-usage-logo")?.dataset.provider;
      const nativeName = usageLabel?.match(/^(.+?)(?:\s*的用量\s*[：:]|\s+usage\s*:)/i)?.[1]?.trim();
      const name = providerNames[provider] ?? nativeName ?? label("账号用量", "Account usage");
      if (button.dataset.skinUsageName !== name) button.dataset.skinUsageName = name;
      // The native ring uses a 0–100 path. An existing track without an arc has zero remaining.
      const windows = button.querySelectorAll(".window-rail-usage-ring > g, .window-rail-usage-ring:not(:has(> g))");
      const remaining = [...windows].map(window => {
        const dash = window.querySelector(".window-rail-usage-arc")?.getAttribute("stroke-dasharray");
        return dash ? Number(dash.split(/\s+/)[0]) : 0;
      }).filter(value => Number.isFinite(value) && value >= 0 && value <= 100);
      const minimum = remaining.length ? Math.min(...remaining) : null;
      const value = minimum === null ? "—" : percentage.format(minimum / 100);
      button.style.setProperty("--skin-remaining", (minimum ?? 0) + "%");
      if (button.dataset.skinUsageValue !== value) button.dataset.skinUsageValue = value;
    }
  }

  function updateServerTabs() {
    for (const button of document.querySelectorAll(".app-frame > .server-rail button.server-rail-button:not(.server-rail-action,.server-rail-folder)")) {
      // Native labels append connection status after the name. Keep the full accessible label.
      const label = button.getAttribute("aria-label") ?? "";
      const name = label.replace(/^(?:Server|服务器)\s+/i, "").replace(/, (?:出错|Error)(?:, .*|$)/i, "");
      button.toggleAttribute("data-skin-server-error", /, (?:出错|Error)(?:, |$)/i.test(label));
      if (name && button.dataset.skinServerTabName !== name) button.dataset.skinServerTabName = name;
    }
  }

  // The list has no task IDs. Let OpenBot select the row, then use its own
  // permission-checked tab menu. Never dispatch the destructive action.
  let pendingDelete;
  function requestThreadDelete(row) {
    const title = row.querySelector(".agent-threads-menu-title")?.textContent;
    const header = document.querySelector(".conversation-header .agent-threads-header");
    if (!title || !header) return;
    const menu = row.closest(".agent-threads-menu");
    row.focus();
    row.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Enter", code: "Enter", bubbles: true, cancelable: true,
    }));
    const deadline = performance.now() + 1200;
    function showActions() {
      if (events.signal.aborted || !header.isConnected || performance.now() > deadline) return;
      const active = header.querySelector('.agent-threads-tab[aria-selected="true"], .agent-threads-switcher');
      if (menu.isConnected || !active || active.title !== title) {
        requestAnimationFrame(showActions);
        return;
      }
      const bounds = active.getBoundingClientRect();
      pendingDelete = { active, title, deadline };
      active.dispatchEvent(new MouseEvent("contextmenu", {
        bubbles: true, cancelable: true, clientX: bounds.left, clientY: bounds.bottom,
      }));
    }
    requestAnimationFrame(showActions);
  }

  function prepareDeleteMenu(actions) {
    const pending = pendingDelete;
    pendingDelete = null;
    if (!pending || performance.now() > pending.deadline ||
        !pending.active.isConnected || pending.active.title !== pending.title) return;
    const remove = actions.querySelector(".ui-action-menu-danger");
    const allowed = remove && remove.ariaDisabled !== "true";
    actions.dataset.skinDeleteTitle = allowed ? pending.title : label("当前话题无法删除", "This topic cannot be deleted");
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "skin-thread-cancel";
    cancel.textContent = label("取消", "Cancel");
    cancel.onclick = () => actions.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Escape", code: "Escape", bubbles: true, cancelable: true,
    }));
    actions.append(cancel);
  }

  function addThreadButtons(menu) {
    for (const row of menu.querySelectorAll(".agent-threads-menu-item")) {
      if (row.querySelector(".skin-thread-delete")) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "skin-thread-delete";
      button.title = label("删除话题", "Delete topic");
      button.setAttribute("aria-label", button.title);
      button.textContent = "×";
      // The native menu selects on pointer-up, before a normal click.
      for (const type of ["pointerdown", "pointerup", "mousedown", "keydown"]) {
        button.addEventListener(type, event => event.stopPropagation());
      }
      button.onclick = event => {
        event.stopPropagation();
        requestThreadDelete(row);
      };
      row.append(button);
    }
  }

  // Watch only the portal hosts, never streamed messages.
  const portals = new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node instanceof Element && node.matches("[data-popper-positioner]")) {
          const menu = node.querySelector(".agent-threads-menu");
          if (menu) addThreadButtons(menu);
          if (pendingDelete) {
            const actions = node.querySelector(".agent-threads-tab-menu");
            if (actions) prepareDeleteMenu(actions);
          }
        }
      }
    }
  });
  function watchMenus() {
    portals.observe(document.body, { childList: true });
    document.querySelectorAll(".agent-threads-menu").forEach(addThreadButtons);
  }
  if (document.body) watchMenus();
  else document.addEventListener("DOMContentLoaded", watchMenus, { ...listen, once: true });

  function contextSurface(target) {
    return target instanceof Element && target.closest(".context-meter-trigger, .context-meter-popover");
  }

  function hoverContext() {
    document.addEventListener("click", event => {
      const trigger = contextSurface(event.target);
      if (!trigger?.matches(".context-meter-trigger") || trigger === contextAnchor) return;
      contextAnchor?.removeAttribute("data-skin-context-anchor");
      trigger.setAttribute("data-skin-context-anchor", "");
      contextAnchor = trigger;
    }, { ...listen, capture: true });
    document.addEventListener("pointerover", event => {
      if (event.pointerType !== "mouse") return;
      const target = contextSurface(event.target);
      if (!target || target === contextSurface(event.relatedTarget)) return;
      clearTimeout(contextTimer);
      if (!target.matches(".context-meter-trigger") || target.getAttribute("aria-expanded") === "true") return;
      contextTimer = setTimeout(() => {
        if (!target.isConnected || !target.matches(":hover") || target.disabled ||
            document.activeElement?.closest(".composer-editor-root")) return;
        contextHover = target;
        target.click();
      }, 350);
    }, listen);
    document.addEventListener("pointerout", event => {
      if (event.pointerType !== "mouse") return;
      const from = contextSurface(event.target);
      if (!from || contextSurface(event.relatedTarget)) return;
      clearTimeout(contextTimer);
      contextTimer = setTimeout(() => {
        if (contextHover?.getAttribute("aria-expanded") === "true") contextHover.click();
        contextHover = null;
      }, 260);
    }, listen);
    document.addEventListener("pointerdown", event => {
      if (!contextSurface(event.target)) return;
      clearTimeout(contextTimer);
      contextHover = null;
    }, listen);
  }

  function setDrawer(open) {
    if (drawer && drawer.ariaExpanded !== String(open)) drawer.ariaExpanded = String(open);
    if (!open) drawerPinned = false;
  }

  function mountDrawer(rail) {
    drawer?.remove();
    drawer = rail && document.createElement("button");
    if (!drawer) return;
    drawer.type = "button";
    drawer.className = "skin-rail-toggle";
    setDrawer(false);
    drawer.addEventListener("pointerenter", event => {
      if (event.pointerType === "mouse") setDrawer(true);
    }, listen);
    if (!drawerRails.has(rail)) {
      drawerRails.add(rail);
      rail.addEventListener("pointerleave", () => {
        if (!drawerPinned && !rail.contains(document.activeElement)) setDrawer(false);
      }, listen);
    }
    drawer.addEventListener("click", () => {
      // Delegate to the native Agents action so nested pages return in one step.
      const home = rail.querySelector(":scope > .window-rail-group button:has(.lucide-bot)");
      if (home && !home.disabled && !document.querySelector('.app-frame[data-window-page="agents"]')) {
        setDrawer(false);
        home.click();
        return;
      }
      if (drawerPinned) setDrawer(false);
      else {
        drawerPinned = true;
        setDrawer(true);
      }
    }, listen);
    rail.prepend(drawer);
  }

  function closeFilter() {
    if (chatFilter?.ariaExpanded === "true") chatFilter.ariaExpanded = "false";
  }

  function updateFilter() {
    const wrap = document.querySelector(".sidebar > .sidebar-search-wrap");
    const selected = document.querySelector('.sidebar-tab[aria-selected="true"]');
    if (!wrap || !selected) {
      chatFilter?.remove();
      chatFilter = null;
      return;
    }
    if (chatFilter?.parentElement !== wrap) {
      chatFilter?.remove();
      chatFilter = document.createElement("button");
      chatFilter.type = "button";
      chatFilter.className = "skin-chat-filter";
      chatFilter.ariaExpanded = "false";
      chatFilter.addEventListener("click", () => {
        chatFilter.ariaExpanded = String(chatFilter.ariaExpanded !== "true");
      });
      wrap.prepend(chatFilter);
    }
    const name = selected.querySelector(".sidebar-tab-name")?.textContent ?? selected.textContent;
    if (chatFilter.textContent !== name) chatFilter.textContent = name;
    chatFilter.toggleAttribute("data-default", selected.dataset.key === "all");
  }

  // Derive shortcuts from the actual localized settings sections. No scroll
  // listeners or document-wide searches while the inspector is closed.
  function syncSections() {
    const page = sideIdentity?.parentElement;
    if (!page) {
      sectionNav?.remove();
      sectionNav = null;
      return;
    }
    const headings = page.querySelectorAll(":scope > .settings-link-section > .settings-link-section-title");
    const names = [label("概览", "Overview"), ...Array.from(headings, h => h.textContent.trim())];
    const signature = JSON.stringify(names);
    if (sectionNav?.parentElement === page && sectionNav.dataset.sections === signature) return;
    sectionNav?.remove();
    sectionNav = null;
    if (!headings.length) return;
    const nav = document.createElement("nav");
    nav.className = "skin-section-nav";
    nav.dataset.sections = signature;
    nav.setAttribute("aria-label", label("助手设置分区", "Agent settings sections"));
    names.forEach((name, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = name;
      button.addEventListener("click", () => {
        const panel = page.closest(".settings-panel-content");
        const heading = page.querySelectorAll(":scope > .settings-link-section > .settings-link-section-title")[index - 1];
        if (!panel) return;
        panel.scrollTop = heading ? panel.scrollTop + heading.getBoundingClientRect().top -
          panel.getBoundingClientRect().top - nav.offsetHeight - 12 : 0;
      });
      nav.append(button);
    });
    sideIdentity.after(nav);
    sectionNav = nav;
  }

  function update() {
    const rail = document.querySelector(".app-window > .window-rail");
    if ((rail && drawer?.parentElement !== rail) || (!rail && drawer)) mountDrawer(rail);
    if (drawer) {
      const name = document.querySelector('.app-frame[data-window-page="agents"]')
        ? label("工作区导航", "Workspace navigation")
        : label("返回助手列表", "Back to agents");
      if (drawer.getAttribute("aria-label") !== name) drawer.setAttribute("aria-label", name);
    }
    updateUsage();
    updateServerTabs();
    updateFilter();
    const title = document.querySelector(titleSelector);
    const avatarPicker = document.querySelector(".conversation-panel > .settings-panel .agent-settings-avatar-picker");
    syncMarks(title, avatarPicker);
    if ((avatarPicker && title && sideIdentity?.previousElementSibling !== avatarPicker) || (sideIdentity && (!avatarPicker || !title))) {
      sideIdentity?.remove();
      sideIdentity = null;
      if (avatarPicker && title) {
        sideIdentity = document.createElement("div");
        sideIdentity.className = "skin-inspector-name";
        avatarPicker.after(sideIdentity);
      }
    }
    syncSections();
    if (sideIdentity) {
      const name = title?.querySelector(".conversation-agent-name")?.textContent?.trim() ?? "";
      if (sideIdentity.textContent !== name) sideIdentity.textContent = name;
    }
  }

  document.addEventListener("pointerdown", event => {
    if (drawer && !drawer.parentElement?.contains(event.target)) setDrawer(false);
    if (chatFilter?.ariaExpanded === "true" && !event.target.closest(".skin-chat-filter,.sidebar-tabs,.sidebar-filter-button")) closeFilter();
  }, listen);
  document.addEventListener("click", event => {
    if (chatFilter?.ariaExpanded === "true" && event.target.closest(".sidebar-tab,.sidebar-toggle-button")) closeFilter();
  }, listen);
  document.addEventListener("dragstart", event => {
    // OpenBot's drag sorting assumes a vertical list. Its keyboard and menu
    // reorder actions still operate on the same native server list.
    if (event.target instanceof Element && event.target.closest(".app-frame > .server-rail .server-rail-server-item")) {
      event.preventDefault();
    }
  }, { ...listen, capture: true });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && chatFilter?.ariaExpanded === "true") {
      closeFilter();
      chatFilter.focus();
    }
    if (event.key !== "Escape" || drawer?.getAttribute("aria-expanded") !== "true") return;
    if (drawer.parentElement?.contains(document.activeElement)) drawer.focus();
    setDrawer(false);
  }, listen);
  hoverContext();
  style.cleanupFloatingChrome = () => {
    events.abort();
    portals.disconnect();
    document.querySelectorAll(".skin-thread-delete,.skin-thread-cancel").forEach(button => button.remove());
    document.querySelectorAll("[data-skin-delete-title]").forEach(menu => delete menu.dataset.skinDeleteTitle);
    clearTimeout(contextTimer);
    contextAnchor?.removeAttribute("data-skin-context-anchor");
    chatFilter?.remove();
    drawer?.remove();
    sideIdentity?.remove();
    sectionNav?.remove();
    artwork.remove();
    document.querySelectorAll("[data-skin-mark]").forEach(el => delete el.dataset.skinMark);
    document.querySelectorAll("[data-skin-face]").forEach(el => delete el.dataset.skinFace);
    document.querySelectorAll("[data-skin-usage-value]").forEach(button => {
      delete button.dataset.skinUsageName;
      delete button.dataset.skinUsageValue;
      button.style.removeProperty("--skin-remaining");
    });
    document.querySelectorAll("[data-skin-server-tab-name]").forEach(button => {
      delete button.dataset.skinServerTabName;
      delete button.dataset.skinServerError;
    });
  };
  return update;
}

function code(css) {
  return `(() => {
    if (window !== window.top || location.protocol !== "openbot-app:" ||
        location.host !== "app" || location.pathname !== "/index.html" ||
        new URL(location.href).searchParams.has("surface")) return;
    const mount = () => {
      let style = document.getElementById(${JSON.stringify(styleId)});
      if (!style) {
        style = document.createElement("style");
        style.id = ${JSON.stringify(styleId)};
        document.head.append(style);
      }
      style.textContent = ${JSON.stringify(css)};
      style.cleanupStreamRate?.();
      if (style.skinMetricsVersion !== 16) {
        style.cleanupConversationMetrics?.();
        style.cleanupFloatingChrome?.();
        const updateChrome = (${attachFloatingChrome.toString()})(style);
        (${attachConversationMetrics.toString()})(style, updateChrome);
        style.skinMetricsVersion = 16;
      }
    };
    if (document.head) mount();
    return document.getElementById(${JSON.stringify(styleId)})?.sheet?.cssRules.length ?? 0;
  })()`;
}

async function mountStyle(session, css) {
  const { result, exceptionDetails } = await session.call("Runtime.evaluate", {
    expression: code(css), returnByValue: true,
  });
  if (exceptionDetails) throw new Error("OpenBot could not evaluate the stylesheet mount.");
  return result.value;
}

async function installRule(session, css) {
  await session.call("Page.enable");
  session.onLoad = ({ data }) => {
    if (JSON.parse(data).method !== "Page.domContentEventFired") return;
    void mountStyle(session, css).catch(() => {});
  };
  session.socket.addEventListener("message", session.onLoad);
  if (!(await mountStyle(session, css))) throw new Error("OpenBot did not mount the stylesheet.");
}

async function removeRule(session) {
  if (session.onLoad) session.socket.removeEventListener("message", session.onLoad);
  await session.call("Runtime.evaluate", {
    expression: `(() => {
      const style = document.getElementById(${JSON.stringify(styleId)});
      style?.cleanupStreamRate?.();
      style?.cleanupConversationMetrics?.();
      style?.cleanupFloatingChrome?.();
      style?.remove();
    })()`,
  }).catch(() => {});
  session.socket.close();
}

async function readCss() {
  const path = join(root, cssName);
  const info = await stat(path);
  if (!info.isFile() || info.size < 1 || info.size > limit) throw new Error("The local V4 stylesheet has an invalid size.");
  return readFile(path, "utf8");
}

async function acquire() {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const file = await open(lockPath, "wx", 0o600);
      try { await file.writeFile(String(process.pid)); } finally { await file.close(); }
      return true;
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      const owner = Number(await readFile(lockPath, "utf8").catch(() => ""));
      if (alive(owner) || Date.now() - (await stat(lockPath)).mtimeMs < 3000) return false;
      await unlink(lockPath);
    }
  }
  return false;
}

async function openBotOwner() {
  const lock = await readlink(join(userData, singletonLock)).catch(() => "");
  const pid = Number(lock.match(/-(\d+)$/)?.[1]);
  return alive(pid) ? pid : null;
}

async function getLaunch(pid) {
  try {
    const { stdout } = await exec("/bin/ps", ["-p", String(pid), "-o", "etime=", "-o", "args="]);
    const match = stdout.trim().match(/^([\d:-]+)\s+(.+)$/);
    if (!match) return null;
    const [, elapsed, command] = match;
    if (!command.startsWith(binary) || ![undefined, " "].includes(command[binary.length])) return null;
    const args = command.slice(binary.length).trim().split(/\s+/).filter(Boolean);
    const fresh = /^00:0[0-5]$/.test(elapsed);
    return { args, fresh, debugging: args.some(arg => arg.startsWith("--remote-debugging-port=")) };
  } catch {
    return null;
  }
}

async function awaitEndpoint(pid, stopped) {
  for (let attempt = 0; attempt < 90 && alive(pid) && !stopped(); attempt++) {
    const endpoint = await discover();
    if (endpoint?.pid === pid) return endpoint;
    await sleep(180);
  }
  return null;
}

async function injectSession(endpoint, css, stopped, started) {
  const sessions = new Map();
  let attached = false;
  try {
    while (!stopped() && alive(endpoint.pid)) {
      try {
        const targets = (await fetchJson(endpoint.port, "/json/list")).filter(mainPage);
        const targetIds = new Set(targets.map(target => target.id));
        for (const [id, session] of sessions) {
          if (session.socket.readyState !== WebSocket.OPEN || !targetIds.has(id)) {
            session.socket.close();
            sessions.delete(id);
          }
        }
        for (const target of targets) {
          if (sessions.has(target.id)) continue;
          const session = await connect(endpoint.port, target.id);
          try {
            await installRule(session, css);
            sessions.set(target.id, session);
          } catch {
            session.socket.close();
            continue;
          }
          if (!attached) console.log(`V4 injected into OpenBot pid ${endpoint.pid} in ${Date.now() - started} ms`);
          attached = true;
        }
      } catch {
        // The next poll handles a window reload or a closing process.
      }
      if (!attached && Date.now() - started > 20000) break;
      await sleep(attached ? 1000 : 140);
    }
  } finally {
    await Promise.allSettled([...sessions.values()].map(removeRule));
  }
}

async function handoff(pid, args, stopped) {
  if (await openBotOwner() !== pid || stopped()) return;
  console.log(`V4 taking over cold launch of OpenBot pid ${pid}`);
  // The packaged OpenBot handles SIGTERM by entering its normal shutdown path.
  try { process.kill(pid, "SIGTERM"); }
  catch (error) { if (error.code !== "ESRCH") throw error; }
  for (let attempt = 0; attempt < 150 && alive(pid); attempt++) await sleep(100);
  if (alive(pid) || await openBotOwner() || (await running()).length) return;
  if (stopped()) {
    await exec("/usr/bin/open", ["-a", app]);
    return;
  }
  try {
    await exec("/usr/bin/open", ["-a", app, "--args", "--remote-debugging-port=0",
      "--remote-debugging-address=127.0.0.1", ...args]);
  } catch (error) {
    await exec("/usr/bin/open", ["-a", app]);
    throw error;
  }
}

async function daemon() {
  if (!(await acquire())) return;
  let stopping = false;
  let wake;
  const stopped = () => stopping;
  const stop = () => { stopping = true; wake?.(); };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
  let watcher;
  try {
    watcher = watch(userData, (_event, filename) => {
      if (!filename || filename === singletonLock) wake?.();
    });
    watcher.on("error", error => console.error(error.message));
  } catch (error) {
    if (error.code !== "ENOENT") console.error(error.message);
  }
  function waitForOwnerChange() {
    return new Promise(resolve => {
      const timer = setTimeout(() => wake?.(), 900);
      wake = () => { wake = undefined; clearTimeout(timer); resolve(); };
    });
  }

  try {
    const existing = new Set(await running());
    const css = await readCss();
    let seen = await openBotOwner();
    let handoffTime = 0;
    let pauseUntil = 0;
    const started = Date.now();
    const initial = seen && await getLaunch(seen);
    if (initial?.debugging) {
      const endpoint = await awaitEndpoint(seen, stopped);
      if (endpoint) await injectSession(endpoint, css, stopped, started);
    }
    while (!stopped()) {
      const pid = await openBotOwner();
      if (pid && pid !== seen) {
        seen = pid;
        const alreadyRunning = existing.delete(pid);
        const launch = await getLaunch(pid);
        if (launch?.debugging) {
          const endpoint = await awaitEndpoint(pid, stopped);
          const now = Date.now();
          if (endpoint) await injectSession(endpoint, css, stopped, now - handoffTime < 20000 ? handoffTime : now);
        } else if (!alreadyRunning && launch?.fresh && Date.now() >= pauseUntil &&
            launch.args.every(arg => /^-psn_\d+_\d+$/.test(arg) || arg === "--updated")) {
          handoffTime = Date.now();
          await handoff(pid, launch.args.filter(arg => arg === "--updated"), stopped).catch(error => {
            pauseUntil = Date.now() + 20000;
            console.error(error.message);
          });
          continue;
        }
      } else if (!pid) {
        seen = null;
      }
      if (!stopped()) await waitForOwnerChange();
    }
  } finally {
    watcher?.close();
    await rm(lockPath, { force: true });
    await rm(stopPath, { force: true });
  }
}

const xml = value => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

async function stopService() {
  const active = await exec("/bin/launchctl", ["print", service]).then(() => true, () => false);
  if (active) await exec("/bin/launchctl", ["bootout", service]);
  await stopInjector();
}

async function startService() {
  await exec("/bin/launchctl", ["bootstrap", domain, serviceFile]);
}

async function verifyOwnership() {
  try {
    const { stdout } = await exec("/usr/libexec/PlistBuddy", ["-c", "Print CFBundleIdentifier", join(icon, "Contents/Info.plist")]);
    if (stdout.trim() !== bundleId) throw new Error("Another app already uses the V4 launcher path.");
    return true;
  } catch (error) {
    if ((await stat(icon).catch(e => { if (e.code !== "ENOENT") throw e; }))) throw error;
    return false;
  }
}

async function atomicCopy(from, to) {
  if (from === to) return;
  const temp = to + "." + process.pid + ".tmp";
  try { await copyFile(from, temp); await rename(temp, to); }
  finally { await rm(temp, { force: true }); }
}

async function install() {
  await stat(binary);
  const legacyIcon = await verifyOwnership();
  await mkdir(root, { recursive: true, mode: 0o700 });
  await mkdir(launchAgents, { recursive: true });
  await stopService();
  await atomicCopy(join(source, cssName), join(root, cssName));
  await atomicCopy(fileURLToPath(import.meta.url), installedScript);
  const node = await exec("/usr/bin/which", ["node"]).then(({ stdout }) => stdout.trim(), () => "");
  const executable = node && await realpath(node).catch(() => "") === await realpath(process.execPath) ? node : process.execPath;
  const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>${label}</string>
<key>ProgramArguments</key><array><string>${xml(executable)}</string><string>${xml(installedScript)}</string><string>daemon</string></array>
<key>RunAtLoad</key><true/>
<key>KeepAlive</key><true/>
<key>ThrottleInterval</key><integer>5</integer>
<key>StandardOutPath</key><string>${xml(logFile)}</string>
<key>StandardErrorPath</key><string>${xml(logFile)}</string>
</dict></plist>
`;
  await writeFile(serviceFile, plist);
  await exec("/usr/bin/plutil", ["-lint", serviceFile]);
  await startService();
  if (legacyIcon) await rm(icon, { recursive: true });
  console.log("OpenBot Theme installed. Use the original OpenBot icon.");
}

async function verify() {
  const endpoint = await discover();
  if (!endpoint) throw new Error("No OpenBot loopback CDP session.");
  const targets = await fetchJson(endpoint.port, "/json/list");
  const target = targets.find(mainPage);
  if (!target) throw new Error("OpenBot main window is still loading.");
  const session = await connect(endpoint.port, target.id);
  try {
    if (process.argv.includes("--reload")) {
      await session.call("Page.reload");
      await sleep(350);
    }
    const { result } = await session.call("Runtime.evaluate", {
      expression: `(() => {
        const style = document.getElementById(${JSON.stringify(styleId)});
        const rail = document.querySelector(".window-rail");
        const composer = document.querySelector(".conversation-panel .composer");
        return { rules: style?.sheet?.cssRules.length || 0,
          rail: rail ? getComputedStyle(rail).position : null,
          radius: composer ? getComputedStyle(composer).borderRadius : null };
      })()`, returnByValue: true,
    });
    console.log(JSON.stringify(result.value));
    if (!result.value?.rules) process.exitCode = 1;
  } finally { session.socket.close(); }
}

async function stopInjector() {
  const owner = Number(await readFile(lockPath, "utf8").catch(() => ""));
  if (!alive(owner)) return;
  await writeFile(stopPath, "");
  for (let attempt = 0; attempt < 40 && alive(owner); attempt++) await sleep(200);
  if (alive(owner)) throw new Error("The V4 injector is still stopping.");
}

async function refresh() {
  await stat(serviceFile);
  await stopService();
  await startService();
}

async function uninstall() {
  const legacyIcon = await verifyOwnership();
  const owner = Number(await readFile(lockPath, "utf8").catch(() => ""));
  const managedEndpoint = alive(owner) ? await discover() : null;
  await stopService();
  await rm(serviceFile, { force: true });
  if (legacyIcon) await rm(icon, { recursive: true });
  for (const file of [cssName, "openbot-skin.mjs", "injector.log", "injector.pid", "stop"]) {
    await rm(join(root, file), { force: true });
  }
  if (managedEndpoint && (await running()).includes(managedEndpoint.pid)) {
    await stopApp();
    await exec("/usr/bin/open", ["-a", app]);
  }
  console.log("V4 sidecar uninstalled.");
}

export { connect, fetchJson, installRule, mainPage, removeRule, styleId };

async function main() {
  if (process.platform !== "darwin" || typeof WebSocket !== "function") throw new Error("Requires macOS and Node.js 22 or newer.");
  switch (process.argv[2]) {
    case "install": await install(); break;
    case "daemon": await daemon(); break;
    case "verify": await verify(); break;
    case "refresh": await refresh(); break;
    case "uninstall": await uninstall(); break;
    default: console.log("Usage: node openbot-skin.mjs install | verify [--reload] | refresh | uninstall");
  }
}

if (process.argv[1] && await realpath(process.argv[1]).catch(() => "") === fileURLToPath(import.meta.url)) {
  await main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
