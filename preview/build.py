#!/usr/bin/env python3
# Preview the runtime stylesheet against sample OpenBot markup.
from html import escape
from pathlib import Path

PREVIEW = Path(__file__).resolve().parent
SKIN = PREVIEW.parent / "openbot-grokbot-skin-v4.css"
OUTPUT = PREVIEW / "dist"

BASE = r"""
*{box-sizing:border-box}
html,body{margin:0}
button{font:inherit;color:inherit;background:transparent;border:0}
body{
  min-height:100vh;display:grid;place-items:center;
  background:#0e0f12;
  font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC",sans-serif;
  -webkit-font-smoothing:antialiased;
}
/* 窗口 */
:root[data-openbot-color-scheme="light"] body{background:#e3e4e8}
.app-window{
  position:relative;width:1280px;height:812px;border-radius:14px;overflow:hidden;
  box-shadow:0 18px 54px rgba(0,0,0,.26);
  background:var(--openbot-bg-frame);color:var(--openbot-text-primary);
  font-size:14px;
}
.app-frame{display:flex;height:100%;align-items:stretch}
/* 侧栏 */
.sidebar{width:331px;flex:none;display:flex;flex-direction:column;overflow:hidden}
.sidebar-topbar{flex:none;height:38px;display:flex;align-items:center;gap:3px;padding:2px 7px 0 74px}
.sidebar-toggle-button{margin-inline-start:auto}
.sidebar-tabs{display:flex;align-items:center;gap:10px;height:32px;margin:7px 4px 8px;padding:0 8px;
  border-bottom:1px solid var(--openbot-border-strong);color:var(--openbot-text-secondary);font-size:13px}
.sidebar-tabs button{height:100%;padding:0 4px}
.sidebar-tabs [aria-selected="true"]{color:var(--openbot-text-primary);border-block-end:2px solid currentColor;font-weight:600}
.sidebar-search-wrap{flex:1;min-width:0;display:flex;align-items:center}
.sidebar-search-trigger{display:flex;width:100%;align-items:center;gap:8px;padding:0 10px;height:34px}
.sidebar-icon-button{width:26px;height:26px;border:0;border-radius:7px;background:transparent;color:var(--openbot-text-secondary);font-size:16px;line-height:1;display:flex;align-items:center;justify-content:center}
.sidebar-icon-button:hover{background:var(--openbot-bg-control-hover)}
.sidebar-list{flex:1;overflow:auto;padding:0 4px}
.sidebar-section{display:flex;align-items:center;gap:6px;margin:10px 0 2px;padding:0 8px;font-size:11px;color:var(--openbot-text-dim)}
.sidebar-pinned-list{display:flex;justify-content:center;gap:8px;margin:12px 0 13px;padding:0;list-style:none}
.sidebar-pinned-row{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;width:72px;min-height:96px;padding-inline:4px}
.sidebar-pinned-row .agent-row-avatar{width:54px;height:54px;font-size:20px;border-radius:17px}
.sidebar-pinned-name{display:block;width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px}
.agent-row.sidebar-pinned-row{width:72px;text-align:center}
.agent-row{display:flex;width:100%;text-align:start;align-items:center;gap:10px;padding:7px 8px;border-radius:10px;cursor:default}
.agent-row-avatar{width:46px;height:46px;flex:none;border-radius:13px;display:grid;place-items:center;font-size:16px;color:#181a20}
.agent-row-copy{flex:1;min-width:0}
.agent-row-heading{display:flex;align-items:baseline;gap:6px}
.agent-row-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.agent-row-time{margin-left:auto;flex:none}
.agent-row-summary{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sidebar-list .sidebar-chat-group{display:block}
.sidebar-waiting-group{padding-block-end:8px;border-block-end:1px solid var(--openbot-border-strong)}
.sidebar-waiting-group header{display:flex;align-items:center;gap:6px;height:30px;padding-inline:8px;
  color:var(--openbot-text-secondary);font-size:12px}
.sidebar-waiting-group-count{min-width:16px;padding:1px 4px;border-radius:999px;text-align:center;background:var(--openbot-bg-control)}
.agent-row-avatar{position:relative}
.agent-row-avatar .agent-row-unread-count{display:flex;position:absolute;inset:auto 0 0 auto}
.agent-row-unread-count{display:none;min-width:15px;height:15px;border-radius:999px;align-items:center;justify-content:center;color:#fff}
/* 中栏 */
.conversation-panel{flex:1;min-width:0;display:flex;flex-direction:column}
.conversation-header{display:flex;align-items:center;gap:8px;flex:none}
.conversation-heading-group{display:flex;align-items:center;gap:8px;min-width:0}
.conversation-title{display:flex;align-items:center}
.demo-agent-avatar{display:grid;place-items:center;flex:none;width:22px;height:22px;border-radius:8px;background:#07876a;color:white;font-weight:650;font-size:12px}
.conversation-header-actions{margin-left:auto;display:flex;align-items:center;gap:2px}
.conversation-header-actions .ui-button{display:flex;align-items:center;justify-content:center}
.thread{position:relative;flex:1;overflow:auto;padding:6px 0 18px}
.message-entry{display:flex;align-items:flex-end;gap:8px}
.message-entry+.message-entry{margin-top:10px}
.message-entry-user{justify-content:flex-end}
.ui-bubble{display:block;max-width:620px}
.ui-bubble-content{display:block}
.message-entry-user .ui-bubble-content{padding:10px 14px}
.demo-file{display:flex;align-items:center;gap:10px;margin:12px 22px 0;padding:9px 12px;
  width:fit-content;border:1px solid var(--skin-ring);border-radius:12px;background:var(--openbot-bg-control)}
.demo-file .ic{color:var(--openbot-text-secondary)}
.demo-file small{display:block;margin-top:2px;color:var(--openbot-text-secondary);font-size:11px}
.message-date-divider{margin:22px 0 16px;text-align:center;color:var(--openbot-text-secondary);font-size:11.5px}
/* 输入区 */
.composer-stack{flex:none;position:relative}
.composer{display:flex;flex-direction:column}
.composer-wrap{position:relative}.conversation-panel{position:relative}.composer[data-compact]{position:relative;display:grid;grid-template-columns:28px minmax(0,1fr) auto;align-items:center;gap:6px}
.composer-editor-surface{position:relative;min-height:34px;display:flex;align-items:center;padding:0 8px}
.composer-editor-placeholder{line-height:34px;padding-inline:3px}
.demo-model-label{white-space:nowrap}
.conversation-header-actions .provider-model-trigger{display:flex;align-items:center;gap:6px}
.composer-primary-actions{display:flex;align-items:center;gap:2px;margin-top:2px}
.composer-primary-actions .ui-button{display:flex;align-items:center;gap:5px}
.composer-add{display:grid;place-items:center;width:28px;height:28px}
.composer .context-meter-trigger{border-radius:999px}
.context-meter{display:flex;align-items:center;gap:7px;cursor:default}
.context-meter-ring{width:13px;height:13px;border-radius:50%;background:conic-gradient(var(--openbot-accent) 34%,var(--openbot-border-grouped) 0)}
.context-meter-categories{display:flex;align-items:center;gap:3px}
.context-meter-swatch{width:12px;height:3px;border-radius:2px}
/* Match the native context popover at the current desktop size. */
.context-meter-popover{position:absolute;left:-24px;bottom:119px;z-index:30;width:280px;
  padding:12px 16px 16px;display:flex;flex-direction:column;gap:12px;line-height:20px}
.context-meter-header{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.context-meter-title{margin:0;font-weight:600}
.context-usage-bar{position:relative;display:flex;height:8px;gap:2px}
.context-usage-segment{flex-basis:0;border-radius:3px}
.context-usage-segment[data-category="used"]{min-width:4px;background:var(--openbot-text-secondary)}
.context-usage-segment[data-category="free"]{background:var(--openbot-border-strong)}
.context-usage-threshold{position:absolute;inset-block:-4px;left:80%;width:2px;
  border-radius:2px;background:var(--openbot-text-primary);transform:translateX(-50%)}
.context-meter-tokens,.context-meter-note{margin:0;line-height:18px}
.context-meter-tokens{margin-top:-8px}
.context-meter-note{font-size:13px;color:var(--openbot-text-secondary)}
.context-meter-footer{display:flex;flex-direction:column;gap:6px;margin:0 -16px -16px;
  padding:6px;border-top:1px solid var(--openbot-border-strong)}
.context-meter-action{display:flex;align-items:center;gap:8px;width:100%;height:24px;
  padding:0 10px;border-radius:7px;text-align:start}
.context-meter-action svg{width:14px;height:14px}
/* 入口栏基底 */
.window-rail{display:flex;align-items:center;gap:2px}
.window-rail-button{display:flex;align-items:center;justify-content:center;border:0;background:transparent;color:var(--openbot-text-secondary);font:inherit;cursor:default}
.window-rail-group,.window-rail-end,.window-rail-server-slot{display:flex;align-items:center;gap:2px}
.window-rail-logo{width:32px;height:32px;display:grid;place-items:center}
svg.ic{width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
/* 交通灯 */
.traffic{position:absolute;left:16px;top:15px;display:flex;gap:8px;z-index:50}
.traffic i{width:12px;height:12px;border-radius:50%;display:block}
.traffic i:nth-child(1){background:#ff5f57}.traffic i:nth-child(2){background:#febc2e}.traffic i:nth-child(3){background:#28c840}
"""

ICONS = {
    "bot": '<circle cx="12" cy="9" r="3"/><path d="M6 19c0-2.5 2.7-4.5 6-4.5s6 2 6 4.5"/>',
    "task": '<path d="M5 7h9M5 12h14M5 17h7"/><circle cx="18" cy="7" r="2"/>',
    "flow": '<rect x="3.5" y="4" width="6" height="5" rx="1.4"/><rect x="14.5" y="15" width="6" height="5" rx="1.4"/><path d="M9.5 6.5h3.5a1.5 1.5 0 0 1 1.5 1.5v6.5"/>',
    "usage": '<path d="M4 19V9M9.6 19V5M15.2 19v-7M20.8 19v-4"/>',
    "library": '<rect x="4" y="4.5" width="16" height="15" rx="2.4"/><path d="M4 15l4-4 3.4 3.4L15 11l5 5"/>',
    "client": '<circle cx="9" cy="9" r="3"/><path d="M3.6 19c0-2.8 2.4-4.6 5.4-4.6s5.4 1.8 5.4 4.6"/><path d="M16 8.2h5M16 12h5M16 15.8h3"/>',
    "more": '<circle cx="6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18" cy="12" r="1.3"/>',
    "credits": '<path d="M12 3.6l2.5 5.1 5.6.8-4 4 .9 5.5-5-2.7-5 2.7.9-5.5-4-4 5.6-.8z"/>',
    "market": '<path d="M4 9.5h16l-1.2 9.2a1.6 1.6 0 0 1-1.6 1.4H6.8a1.6 1.6 0 0 1-1.6-1.4Z"/><path d="M8.5 9.5V7.4a3.5 3.5 0 0 1 7 0v2.1"/>',
    "help": '<circle cx="12" cy="12" r="8.2"/><path d="M9.7 9.5a2.4 2.4 0 1 1 3.2 2.3c-.6.2-.9.7-.9 1.3v.4"/><circle cx="12" cy="16.6" r=".8" fill="currentColor" stroke="none"/>',
    "gear": '<circle cx="12" cy="12" r="2.7"/><path d="M19 13.2a7.4 7.4 0 0 0 0-2.4l1.8-1.3-1.9-3.2-2.1.8a7.3 7.3 0 0 0-2-1.2L14.4 3h-3.8l-.4 2.1a7.3 7.3 0 0 0-2 1.2l-2.1-.8L4.2 9.5l1.8 1.3a7.4 7.4 0 0 0 0 2.4l-1.8 1.3 1.9 3.2 2.1-.8a7.3 7.3 0 0 0 2 1.2l.4 2.1h3.8l.4-2.1a7.3 7.3 0 0 0 2-1.2l2.1.8 1.9-3.2z"/>',
    "server": '<rect x="3.4" y="5" width="17.2" height="5.6" rx="1.6"/><rect x="3.4" y="13.4" width="17.2" height="5.6" rx="1.6"/><path d="M6.6 7.8h.01M6.6 16.2h.01"/>',
    "back": '<path d="m14 6-6 6 6 6M8 12h12"/>',
    "forward": '<path d="m10 6 6 6-6 6M4 12h12"/>',
    "pin": '<path d="M8 4h8l-1 5 3 3v2H6v-2l3-3zM12 14v6"/>',
    "mic": '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v4"/>',
    "voice": '<path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/>',
    "model": '<path d="m5 7 4 5-4 5m7 0h7"/>',
    "compact": '<path d="m8 3 0 5-5 0m13 13 0-5 5 0M3 3l5 5m8 8 5 5"/>',
    "new-chat": '<path d="M21 11a9 9 0 0 1-9 9 9 9 0 0 1-4-.9L3 21l1.9-5A9 9 0 1 1 21 11zM9 11h6m-3-3v6"/>',
    "panel": '<rect x="3.6" y="4.6" width="16.8" height="14.8" rx="2.4"/><path d="M14.4 4.6v14.8"/>',
    "search": '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/>',
    "chevron": '<path d="m6 9 6 6 6-6"/>',
    "plus": '<path d="M12 5.5v13M5.5 12h13"/>',
    "send": '<path d="M12 19V6M6.5 11.5 12 6l5.5 5.5"/>',
}
def ic(name, w=16):
    return f'<svg class="ic" style="width:{w}px;height:{w}px"><use href="#i-{name}"/></svg>'

SYMS = '<svg style="display:none" xmlns="http://www.w3.org/2000/svg">' + "".join(
    f'<symbol id="i-{k}" viewBox="0 0 24 24">{v}</symbol>' for k, v in ICONS.items()) + "</svg>"

BOTS = [
    ("#d38aee", "Q", "Gallery QA", "East gallery labels checked", "2:10 PM", True),
    ("#2da98b", "E", "Exhibits", "The visitor route is ready", "1:45 PM", False),
    ("#e49d49", "R", "Research", "Found three openly licensed images", "12:30 PM", False),
    ("#806fe0", "C", "Copy", "The opening text is ready to review", "11:20 AM", False),
    ("#df7965", "S", "Schedule", "Saturday tours are scheduled", "10:05 AM", False),
    ("#559acb", "A", "Archive", "Posters and labels are filed", "9:40 AM", False),
]
PINNED = (BOTS[1], BOTS[3], BOTS[4])


def agent_row(bot):
    color, glyph, name, summary, time, unread = bot
    badge = '<span class="agent-row-unread-count">1</span>' if unread else ''
    return f'''<button type="button" class="agent-row">
      <span class="agent-row-avatar" style="background:{color}">{glyph}{badge}</span>
      <span class="agent-row-copy">
        <span class="agent-row-heading"><span class="agent-row-name">{escape(name)}</span>
          <span class="agent-row-time">{time}</span></span>
        <span class="agent-row-summary">{escape(summary)}</span>
      </span>
    </button>'''


def pinned_rows():
    return "\n".join(
        f'''<li class="sidebar-pinned-item"><button type="button" class="agent-row sidebar-pinned-row"{' aria-current="true"' if name == 'Exhibits' else ''}>
          <span class="agent-row-avatar" style="background:{color}">{glyph}</span>
          <span class="sidebar-pinned-name">{escape(name)}</span>
        </button></li>'''
        for color, glyph, name, *_ in PINNED
    )


def rail_html(attr):
    return f'''<nav class="window-rail" data-skin-rail="full" data-skin-usage {attr}>
  <button type="button" class="skin-rail-toggle" aria-label="Workspace navigation" aria-expanded="{str(attr == 'data-demo="open"').lower()}"></button>
  <div class="window-rail-logo">{ic('bot', 18)}</div>
  <div class="window-rail-group">
    <button type="button" class="window-rail-button" aria-label="Bot" aria-current="page">{ic('bot')}</button>
    <button type="button" class="window-rail-button" aria-label="Tasks">{ic('task')}</button>
    <button type="button" class="window-rail-button" aria-label="Workflows">{ic('flow')}</button>
    <button type="button" class="window-rail-button" aria-label="Usage">{ic('usage')}</button>
    <button type="button" class="window-rail-button" aria-label="Library">{ic('library')}</button>
    <button type="button" class="window-rail-button" aria-label="Clients">{ic('client')}</button>
    <button type="button" class="window-rail-button" aria-label="More">{ic('more')}</button>
  </div>
  <div class="window-rail-end">
    <div class="window-rail-group">
    <button type="button" class="window-rail-button window-rail-usage" aria-label="ChatGPT usage" data-skin-usage-name="ChatGPT" data-skin-usage-value="62%"></button>
    <button type="button" class="window-rail-button" aria-label="Media quota">{ic('credits')}</button>
    <button type="button" class="window-rail-button" aria-label="Marketplace">{ic('market')}</button>
    <button type="button" class="window-rail-button" aria-label="Help">{ic('help')}</button>
    <button type="button" class="window-rail-button credits-rail-chip" aria-label="Credits"><span class="credits-rail-count">10</span></button>
    <button type="button" class="window-rail-button" aria-label="Settings">{ic('gear')}</button>
    </div>
    <div class="window-rail-server-slot">
      <button type="button" class="window-rail-button window-rail-server" data-skin-server-name="Coastline Studio" aria-label="Coastline Studio"><span class="demo-server-avatar">C</span></button>
    </div>
  </div>
</nav>'''


POPOVER = f'''
<div class="ui-popover-menu-surface context-meter-popover" data-expanded>
  <header class="context-meter-header">
    <h2 class="context-meter-title" data-expanded>Context</h2>
    <span class="context-meter-percent" data-level="normal">34%</span>
  </header>
  <div class="context-usage-bar">
    <span class="context-usage-segment" data-category="used" style="flex-grow:34"></span>
    <span class="context-usage-segment" data-category="free" style="flex-grow:66"></span>
    <span class="context-usage-threshold"></span>
  </div>
  <p class="context-meter-tokens">68,420 / 200,000 tokens</p>
  <p class="context-meter-note" data-expanded>Context is automatically compacted at 80%.</p>
  <footer class="context-meter-footer">
    <button type="button" class="ui-button context-meter-action">{ic("compact", 14)}<span>Compact now</span></button>
    <button type="button" class="ui-button context-meter-action">{ic("new-chat", 14)}<span>New chat</span></button>
  </footer>
</div>'''


FRAME = '''
<svg style="display:none">{syms}</svg>
<div class="app-window">
  <div class="traffic"><i></i><i></i><i></i></div>
  {rail}
  <div class="app-frame app-frame-edge app-frame-platform-darwin" data-window-page-kind="agents">
    <aside class="sidebar">
      <div class="sidebar-topbar">
        <button type="button" class="sidebar-icon-button" aria-label="Back">{back}</button>
        <button type="button" class="sidebar-icon-button" aria-label="Forward" disabled>{forward}</button>
        <button type="button" class="sidebar-icon-button sidebar-toggle-button" aria-label="Collapse sidebar">{panel}</button>
      </div>
      <div class="sidebar-search-wrap">
        <button type="button" class="sidebar-search-trigger" aria-label="Search">{search}</button>
        <button type="button" class="ui-button sidebar-icon-button sidebar-new-button" aria-label="New Bot">{plus}</button>
      </div>
      <div class="sidebar-tabs" role="tablist">
        <button type="button" role="tab" aria-selected="true">All</button>
        <button type="button" role="tab" aria-selected="false">Unread</button>
      </div>
      <nav class="sidebar-list" aria-label="Conversations">
        <section class="sidebar-pinned-group"><ul class="sidebar-pinned-list">{pinned}</ul></section>
        <section class="sidebar-chat-group sidebar-waiting-group sidebar-unread-group">
          <header>Unread <span class="sidebar-waiting-group-count">1</span></header>
          {unread}
        </section>
        <section class="sidebar-chat-group sidebar-section">{rows}</section>
      </nav>
    </aside>
    <main class="conversation-panel" data-skin-editor data-skin-picker>
      <header class="conversation-header" data-skin-title>
        <div class="conversation-heading-group">
          <button type="button" class="ui-button conversation-title">
            <span class="agent-avatar demo-agent-avatar">E</span><span class="conversation-agent-name">Exhibits</span>
          </button>
          <div class="agent-threads-header"><button type="button" class="ui-button agent-threads-menu-button" aria-label="All threads">{chevron}</button></div>
        </div>
        <div class="conversation-header-actions">
          <button type="button" class="ui-button header-panel-toggle" aria-label="Pinned messages">{pin}</button>
          <div class="provider-model-picker"><button type="button" class="provider-model-trigger">{model}<span class="provider-model-trigger-name demo-model-label">Example model</span> · Standard {chevron}</button></div>
        </div>
      </header>
      <div class="side-panel-toggle-slot"><button type="button" class="ui-button header-panel-toggle side-panel-toggle" aria-label="Open side panel" aria-expanded="false">{panel}</button></div>
      <div class="conversation-scroll thread">
        <div class="message-date-divider">Today at 2:08 PM</div>
        <div class="message-entry message-entry-user"><div class="ui-bubble"><div class="ui-bubble-content">Can we make a 20-minute route for first-time visitors to Saturday’s Letters from the Coast exhibit?</div></div></div>
        <div class="message-entry message-entry-agent"><div class="ui-bubble"><div class="ui-bubble-content">
          Start with the tide map by the entrance, follow the wall to the old pier photographs, then stop at the sound archive. Give visitors one detail to look or listen for at each stop.
        </div></div></div>
        <div class="message-entry message-entry-user"><div class="ui-bubble"><div class="ui-bubble-content">Leave five minutes to write a postcard. Could you put the route on a card for the entrance?</div></div></div>
        <div class="message-entry message-entry-agent"><div class="ui-bubble"><div class="ui-bubble-content">
          The visitor card is ready. <strong>Tide map (4 min) → Pier photographs (6 min) → Sound archive (5 min) → Postcards (5 min).</strong>
        </div></div></div>
        <div class="demo-file">{library}<span>Letters from the Coast - Visitor Route.pdf<small>PDF · 124 KB</small></span></div>
      </div>
      <div class="composer-wrap" data-skin-metrics>
        {popover}
        <div class="skin-metrics" style="--skin-context-reserve: 184px"><span>Output speed ≈ 36 tok/s</span></div>
        <div class="composer" data-compact>
          <button type="button" class="ui-button composer-button composer-add" aria-label="Add attachment">{plus}</button>
          <div class="composer-editor-surface"><div class="composer-editor-placeholder">Message Exhibits…</div></div>
          <div class="composer-primary-actions">
            <button type="button" class="composer-button context-meter-trigger" aria-label="Context 34%" data-skin-context-count="68.4k / 200k"><span class="context-meter-ring"></span></button>
            <button type="button" class="ui-button demo-mic" aria-label="Dictation">{mic}</button>
            <button type="button" class="ui-button" aria-label="Voice mode">{voice}</button>
          </div>
        </div>
      </div>
    </main>
  </div>
</div>
'''

DEMO_CSS = '''<style>
.app-window>.window-rail{position:absolute;inset-block-end:0;inset-inline-start:0}
.sidebar{position:relative}
.app-frame{--openbot-control-sm:28px}
.sidebar-topbar button:disabled{opacity:.35}
.demo-server-avatar{display:grid;place-items:center;width:24px;height:24px;flex:none;
  border-radius:50%;background:#565a72;color:white;font-size:12px}
.agent-threads-menu-button{display:grid;place-items:center;color:var(--openbot-text-secondary)}
.composer-primary-actions .demo-mic{width:29px;height:29px;justify-content:center;border-radius:50%;
  background:var(--openbot-bg-control-active)}
.composer-primary-actions button:last-child{height:29px;padding-inline:7px}
.agent-row{color:var(--openbot-text-primary)}
.agent-row-heading .agent-row-time{font-size:11px;color:var(--openbot-text-secondary)}
.agent-row-summary{display:block}

.side-panel-toggle-slot{position:absolute;inset:0 12px auto auto;display:flex;align-items:center}
.side-panel-toggle-slot .side-panel-toggle{display:flex;align-items:center;justify-content:center}
</style>'''
def page(scheme, rail_attr, caption, show_popover, skin):
    block = FRAME.format(
        syms=SYMS, unread=agent_row(BOTS[0]), rows="\n".join(agent_row(bot) for bot in (BOTS[2], BOTS[5])),
        pinned=pinned_rows(), panel=ic("panel"), back=ic("back"), forward=ic("forward"), pin=ic("pin"),
        plus=ic("plus"), search=ic("search"), chevron=ic("chevron", 12), model=ic("model", 13),
        library=ic("library", 19), mic=ic("mic"), voice=ic("voice"), popover=POPOVER if show_popover else "",
        rail=rail_html(rail_attr),
    )
    return f'''<!doctype html><html lang="en" data-openbot-color-scheme="{scheme}"><head><meta charset="utf-8">
<title>OpenBot Skin · v5 · {caption}</title>
<style>{BASE}</style>
<style>{skin}</style>
{DEMO_CSS}
</head><body>
{block}
</body></html>'''

VARIANTS = {
    "v5-dark-closed.html": ("dark", 'data-demo="closed"', "Dark · Context", True),
    "v5-dark-open.html": ("dark", 'data-demo="open"', "Dark · Workspace drawer", False),
    "v5-light-closed.html": ("light", 'data-demo="closed"', "Light · Default", False),
    "v5-light-open.html": ("light", 'data-demo="open"', "Light · Workspace drawer", False),
}
def main():
    skin = SKIN.read_text(encoding="utf-8")
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for name, (scheme, rail, caption, popover) in VARIANTS.items():
        output = OUTPUT / name
        output.write_text(page(scheme, rail, caption, popover, skin), encoding="utf-8")
        print(output.relative_to(PREVIEW.parent))


if __name__ == "__main__":
    main()
