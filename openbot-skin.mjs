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

function attachConversationMetrics(style) {
  const agent = window.openbot?.agent;
  const panes = new Map();
  let serverButton;

  function createPane(wrap) {
    const panel = wrap.parentElement;
    let locale, countFormat;
    let selectedAgent, selectedTask, contextButton;
    let selectedThread, selectedUsage;
    let metrics, context, speed;
    let turnId, eventTime, eventTokens, eventWindow;
    let live = false;
    let lastRate = 0;
    let domSample;
    const contextResize = new ResizeObserver(([entry]) => {
      if (entry.target === contextButton) reserveContextSpace();
    });

    function reserveContextSpace() {
      if (!metrics) return;
      const width = contextButton?.getBoundingClientRect().width ?? 0;
      metrics.style.setProperty("--skin-context-reserve", width ? `${Math.ceil(width) + 8}px` : "0px");
    }

    function followContextButton(button) {
      if (contextButton !== button) {
        if (contextButton) delete contextButton.dataset.skinContextCount;
        contextResize.disconnect();
        contextButton = button;
        if (button) contextResize.observe(button);
        reserveContextSpace();
      }
    }

    function estimate(text) {
      const cjk = text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu)?.length ?? 0;
      return cjk + (text.length - cjk) / 4;
    }

    function startTurn(id) {
      turnId = id;
      live = true;
      lastRate = 0;
      eventTime = eventTokens = 0;
      eventWindow = [];
      domSample = null;
    }

    function readContext(snapshot) {
      if (!selectedThread || !selectedAgent) return;
      const states = selectedTask ? snapshot?.threadContextStates : snapshot?.contextStates;
      selectedUsage = states?.find(state => state.agentId === selectedAgent &&
        state.threadId === selectedThread)?.usage;
      const activeTurn = snapshot?.activeTurns?.find(turn => turn.agentId === selectedAgent &&
        turn.threadId === selectedThread);
      if (activeTurn && activeTurn.turnId !== turnId) startTurn(activeTurn.turnId);
    }

    function onAgentEvent(event) {
      if (event.type === "runtime-snapshot") return readContext(event.snapshot);
      const output = event.type === "conversation-delta" || event.type === "agent-task-conversation-delta";
      const turn = event.type === "thread-turn-completed" ? event.turn : event;
      if (!selectedAgent || turn.agentId !== selectedAgent) return;
      const matchesTask = selectedTask && event.taskId === selectedTask;
      if (!matchesTask && (!selectedThread || turn.threadId !== selectedThread)) return;
      if (turn.type === "turn-started") startTurn(turn.turnId);
      if (turn.type === "turn-completed" && turn.turnId === turnId && !turn.continues) live = false;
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
    }

    function syncConversation(agentId, taskId) {
      if (agentId === selectedAgent && taskId === selectedTask) return;
      selectedAgent = agentId;
      selectedTask = taskId;
      selectedThread = null;
      selectedUsage = null;
      startTurn(null);
      live = false;
      if (!agentId || !agent) return;

      void (async () => {
        const task = taskId
          ? (await agent.listTasks?.(agentId))?.tasks.find(task => task.id === taskId)
          : null;
        const threadId = taskId
          ? task?.threadId
          : (await agent.listAgents?.())?.find(row => row.id === agentId)?.threadId;
        if (selectedAgent !== agentId || selectedTask !== taskId) return;
        selectedThread = threadId;
        if (task?.activeTurnId && !turnId) startTurn(task.activeTurnId);
        const snapshot = await agent.getRuntimeSnapshot?.();
        if (selectedAgent === agentId && selectedTask === taskId && snapshot) readContext(snapshot);
      })().catch(() => {});
    }

    function updateRateFromRenderer(composer, now) {
      if (eventTime) return;
      const scroller = panel.querySelector(composer.matches(".agent-thread-composer")
        ? ":scope > .agent-thread-scroll"
        : ":scope > .conversation-scroll:not(.agent-thread-scroll)");
      const stream = [...(scroller?.querySelectorAll(".message-entry-agent [data-streaming], .message-entry-agent[data-streaming]") ?? [])].at(-1);
      const text = stream?.querySelector(".message-markdown") ?? stream;
      if (!text) { domSample = null; return; }
      if (domSample?.element !== text) {
        lastRate = 0;
        domSample = { element: text, tokens: estimate(text.textContent ?? ""), time: now };
        return;
      }
      if (now - domSample.time >= 650) {
        const tokens = estimate(text.textContent ?? "");
        const delta = tokens - domSample.tokens;
        if (delta > 0) lastRate = Math.max(1, Math.round(delta * 1000 / (now - domSample.time)));
        domSample = { element: text, tokens, time: now };
      }
    }

    function update(composer, agentId, taskId) {
      syncConversation(agentId, taskId);
      if (!metrics || metrics.nextElementSibling !== composer) {
        metrics?.remove();
        metrics = document.createElement("div");
        metrics.className = "skin-metrics";
        context = document.createElement("span");
        speed = document.createElement("span");
        metrics.append(context, speed);
        composer.before(metrics);
        reserveContextSpace();
      }
      const language = document.documentElement.lang || undefined;
      if (!countFormat || locale !== language) {
        locale = language;
        countFormat = new Intl.NumberFormat(language, { notation: "compact" });
      }
      const zh = language?.startsWith("zh");
      const contextLabel = zh ? "上下文" : "Context";
      const rateLabel = zh ? "生成速度" : "Output speed";
      const tip = zh ? "按收到的输出文字估算" : "Estimated from the text received";
      if (speed.title !== tip) speed.title = tip;
      const button = composer.querySelector(".context-meter-trigger");
      followContextButton(button);
      const used = selectedUsage?.usedTokens;
      const total = selectedUsage?.windowTokens;
      const usage = Number.isFinite(used) && total > 0
        ? `${selectedUsage.estimated ? "≈ " : ""}${countFormat.format(used)} / ${countFormat.format(total)}` : "";
      if (button) {
        if (usage && button.dataset.skinContextCount !== usage) button.dataset.skinContextCount = usage;
        else if (!usage) delete button.dataset.skinContextCount;
      }
      context.hidden = Boolean(button);
      const contextText = `${contextLabel} ${usage || "—"}`;
      if (context.textContent !== contextText) context.textContent = contextText;

      const now = performance.now();
      updateRateFromRenderer(composer, now);
      const receiving = (live && (!eventTime || now - eventTime < 3500)) || Boolean(domSample);
      const value = lastRate > 0
        ? `${receiving ? "" : (zh ? "上次 " : "Last ")}≈ ${lastRate} tok/s`
        : (receiving ? (zh ? "等待输出" : "Waiting for text") : "—");
      if (speed.textContent !== `${rateLabel} ${value}`) speed.textContent = `${rateLabel} ${value}`;
    }

    return {
      update,
      onAgentEvent,
      dispose() {
        selectedAgent = selectedTask = null;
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
    syncServerName();
    const row = document.querySelector(".sidebar .agent-row-active");
    const pinnedKey = row?.closest("[data-pinned-key]")?.dataset.pinnedKey;
    const agentId = row?.closest("[data-chat-id]")?.dataset.chatId ??
      (pinnedKey?.startsWith("agent:") ? pinnedKey.slice("agent:".length) : undefined);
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
      panes.get(wrap).update(composer, paneAgent, taskId);
    }
  }

  const unsubscribe = agent?.onEvent?.(event => {
    for (const pane of panes.values()) pane.onAgentEvent(event);
  });
  update();
  const timer = setInterval(update, 400);
  style.cleanupConversationMetrics = () => {
    clearInterval(timer);
    unsubscribe?.();
    for (const pane of panes.values()) pane.dispose();
    if (serverButton) delete serverButton.dataset.skinServerName;
  };
}

function attachFloatingChrome(style) {
  const events = new AbortController();
  const listen = { signal: events.signal };
  const sidebarSelector = ".app-frame > .sidebar";
  const titleSelector = ".conversation-panel > .conversation-header .conversation-title";
  const branchSelector = ".conversation-panel > .conversation-header :is(.agent-threads-menu-button,.agent-threads-switcher)";
  const label = (chinese, english) => document.documentElement.lang.startsWith("zh") ? chinese : english;
  let drawer, hero, titleSource, branchTrigger, sideIdentity, sideTitle;
  let drawerPinned = false;
  let contextHover, contextTimer;

  function contextSurface(target) {
    return target instanceof Element && target.closest(".context-meter-trigger, .context-meter-popover");
  }

  function hoverContext() {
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
    drawer?.setAttribute("aria-expanded", String(open));
    if (!open) drawerPinned = false;
  }

  function mountDrawer(rail) {
    drawer?.remove();
    drawer = rail && document.createElement("button");
    if (!drawer) return;
    drawer.type = "button";
    drawer.className = "skin-rail-toggle";
    drawer.setAttribute("aria-label", label("工作区导航", "Workspace navigation"));
    setDrawer(false);
    drawer.addEventListener("pointerenter", event => {
      if (event.pointerType === "mouse") setDrawer(true);
    }, listen);
    rail.addEventListener("pointerleave", () => {
      if (!drawerPinned && !rail.contains(document.activeElement)) setDrawer(false);
    }, listen);
    drawer.addEventListener("click", () => {
      if (drawerPinned) setDrawer(false);
      else {
        drawerPinned = true;
        setDrawer(true);
      }
    }, listen);
    rail.prepend(drawer);
  }

  function identity(target, source) {
    const avatar = source.querySelector(".agent-avatar");
    const name = source.querySelector(".conversation-agent-name")?.textContent?.trim();
    if (!avatar || !name) return;
    const portrait = avatar.cloneNode(true);
    portrait.setAttribute("aria-hidden", "true");
    if (portrait.tagName === "BUTTON") portrait.tabIndex = -1;
    const caption = document.createElement("span");
    caption.className = "skin-bot-name";
    caption.textContent = name;
    const state = document.createElement("span");
    state.className = "skin-bot-state";
    target.replaceChildren(portrait, caption, state);
    target.dataset.skinName = name;
  }

  function mountHero(sidebar) {
    hero?.remove();
    hero = sidebar && document.createElement("button");
    if (!hero) return;
    hero.type = "button";
    hero.className = "skin-bot-trigger";
    hero.addEventListener("click", () => {
      branchTrigger = document.querySelector(branchSelector);
      if (!branchTrigger) {
        titleSource?.click();
        return;
      }
      branchTrigger.dispatchEvent(new KeyboardEvent("keydown", {
        key: branchTrigger.getAttribute("aria-expanded") === "true" ? "Escape" : "ArrowDown",
        bubbles: true, cancelable: true,
      }));
      requestAnimationFrame(positionBranchMenu);
    }, listen);
    sidebar.querySelector(":scope > .sidebar-search-wrap")?.after(hero);
  }

  function positionBranchMenu() {
    if (!hero) return;
    const expanded = branchTrigger?.getAttribute("aria-expanded") === "true";
    const popup = expanded && document.querySelector(".agent-threads-menu")?.parentElement;
    const visible = Boolean(popup);
    const wasExpanded = hero.getAttribute("aria-expanded") === "true";
    if (hero.hasAttribute("data-has-branches")) hero.setAttribute("aria-expanded", String(visible));
    else hero.removeAttribute("aria-expanded");
    if (!visible) {
      if (wasExpanded && (document.activeElement === document.body || document.activeElement === branchTrigger)) {
        hero.focus({ preventScroll: true });
      }
      return;
    }
    const sidebar = hero.closest(sidebarSelector).getBoundingClientRect();
    popup.classList.add("skin-branch-popover");
    popup.style.setProperty("--skin-branch-left", `${sidebar.left + 12}px`);
    popup.style.setProperty("--skin-branch-top", `${hero.getBoundingClientRect().bottom + 8}px`);
    popup.style.setProperty("--skin-branch-width", `${Math.max(0, sidebar.width - 24)}px`);
  }

  function update() {
    const rail = document.querySelector(".app-window > .window-rail");
    if ((rail && drawer?.parentElement !== rail) || (!rail && drawer)) mountDrawer(rail);
    const sidebar = document.querySelector(sidebarSelector);
    const title = document.querySelector(titleSelector);
    if (sidebar?.classList.contains("sidebar-compact") || !title?.querySelector(".agent-avatar") ||
        !sidebar?.querySelector(":scope > .sidebar-search-wrap")) {
      hero?.remove();
      hero = null;
    } else {
      if (hero?.parentElement !== sidebar) mountHero(sidebar);
      const trigger = document.querySelector(branchSelector);
      hero.toggleAttribute("data-has-branches", Boolean(trigger));
      hero.toggleAttribute("data-pinned", Boolean(sidebar.querySelector(".sidebar-pinned-row.agent-row-active")));
      if (trigger) hero.setAttribute("aria-haspopup", "menu");
      else hero.removeAttribute("aria-haspopup");
      if (title !== titleSource || hero.dataset.skinName !== title.querySelector(".conversation-agent-name")?.textContent?.trim()) {
        identity(hero, title);
      }
      const state = hero.querySelector(".skin-bot-state");
      if (state) {
        const selected = title.closest(".conversation-header").querySelector(
          ".agent-threads-tab[aria-selected='true'] .agent-threads-tab-title, .agent-threads-switcher .agent-threads-tab-title",
        )?.textContent?.trim();
        const text = trigger ? selected || label("主会话", "Main conversation") : "";
        if (state.textContent !== text) state.textContent = text;
      }
      if (branchTrigger && branchTrigger !== trigger) {
        branchTrigger = null;
        hero.removeAttribute("aria-expanded");
      }
    }
    titleSource = title;
    positionBranchMenu();

    const avatarPicker = document.querySelector(".conversation-panel > .settings-panel .agent-settings-avatar-picker");
    if (sideIdentity?.parentElement !== avatarPicker?.parentElement || (avatarPicker && sideTitle !== title)) {
      sideIdentity?.remove();
      sideIdentity = null;
      if (avatarPicker && title) {
        sideIdentity = document.createElement("div");
        sideIdentity.className = "skin-inspector-name";
        sideIdentity.textContent = title.querySelector(".conversation-agent-name")?.textContent?.trim() ?? "";
        avatarPicker.after(sideIdentity);
      }
    }
    sideTitle = title;
  }

  document.addEventListener("pointerdown", event => {
    if (drawer && !drawer.parentElement?.contains(event.target)) setDrawer(false);
  }, listen);
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || drawer?.getAttribute("aria-expanded") !== "true") return;
    if (drawer.parentElement?.contains(document.activeElement)) drawer.focus();
    setDrawer(false);
  }, listen);
  window.addEventListener("resize", positionBranchMenu, listen);
  hoverContext();
  update();
  const timer = setInterval(update, 250);
  style.cleanupFloatingChrome = () => {
    events.abort();
    clearInterval(timer);
    clearTimeout(contextTimer);
    drawer?.remove();
    hero?.remove();
    sideIdentity?.remove();
    document.querySelectorAll(".skin-branch-popover").forEach(popup => {
      popup.classList.remove("skin-branch-popover");
      for (const property of ["left", "top", "width"]) popup.style.removeProperty("--skin-branch-" + property);
    });
  };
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
      if (!style.cleanupConversationMetrics) (${attachConversationMetrics.toString()})(style);
      if (!style.cleanupFloatingChrome) (${attachFloatingChrome.toString()})(style);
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
