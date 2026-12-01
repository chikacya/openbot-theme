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
  background:
    radial-gradient(120% 90% at 12% 8%, #6ea6d8 0%, #4a7fae 26%, transparent 58%),
    radial-gradient(90% 80% at 88% 14%, #e8a07a 0%, #c97a52 22%, transparent 55%),
    radial-gradient(120% 120% at 50% 110%, #2f7f8a 0%, #1d4a58 40%, transparent 72%),
    #7fa7c4;
  font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC",sans-serif;
  -webkit-font-smoothing:antialiased;
}
/* 窗口 */
.app-window{
  position:relative;width:1280px;height:812px;border-radius:14px;overflow:hidden;
  box-shadow:0 40px 90px rgba(0,0,0,.45),0 2px 0 rgba(255,255,255,.06) inset;
  background:var(--openbot-bg-frame);color:var(--openbot-text-primary);
  font-size:14px;
}
.app-frame{display:flex;height:100%;align-items:stretch}
/* 侧栏 */
.sidebar{width:230px;flex:none;display:flex;flex-direction:column;overflow:hidden}
.sidebar-topbar{display:flex;align-items:center;gap:8px;padding:44px 10px 6px}
.sidebar-search-wrap{flex:1;min-width:0;display:flex;align-items:center}
.sidebar-search-trigger{display:flex;width:100%;align-items:center;gap:8px;padding:0 10px;height:34px}
.sidebar-search-trigger::before{content:"";width:13px;height:13px;border:1.6px solid currentColor;border-radius:50%;opacity:.65}
.sidebar-search-trigger::after{content:"";width:6px;height:1.5px;background:currentColor;transform:translate(-7px,6px) rotate(45deg)}
.sidebar-icon-button{width:26px;height:26px;border:0;border-radius:7px;background:transparent;color:var(--openbot-text-secondary);font-size:16px;line-height:1;display:flex;align-items:center;justify-content:center}
.sidebar-icon-button:hover{background:var(--openbot-bg-control-hover)}
.sidebar-list{flex:1;overflow:auto;padding:0 2px}
.sidebar-section{display:flex;align-items:center;gap:6px;margin:10px 0 2px;padding:0 8px;font-size:11px;color:var(--openbot-text-dim)}
.sidebar-section-chevron{width:8px;height:8px;border-right:1.4px solid currentColor;border-bottom:1.4px solid currentColor;transform:rotate(45deg);margin-left:auto}
.agent-row{display:flex;align-items:center;gap:10px;padding:7px 8px;border-radius:10px;cursor:default}
.agent-row-avatar{width:34px;height:34px;flex:none;border-radius:9px;display:grid;place-items:center;font-size:16px;color:#0b0b0c}
.agent-row-copy{flex:1;min-width:0}
.agent-row-heading{display:flex;align-items:baseline;gap:6px}
.agent-row-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.agent-row-time{margin-left:auto;flex:none}
.agent-row-summary{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.agent-row-agent-status{width:7px;height:7px;flex:none;border-radius:50%;background:var(--openbot-accent)}
.agent-row-unread-count{display:none;min-width:15px;height:15px;border-radius:999px;align-items:center;justify-content:center;color:#fff}
/* 中栏 */
.conversation-panel{flex:1;min-width:0;display:flex;flex-direction:column}
.conversation-header{display:flex;align-items:center;gap:8px;flex:none}
.conversation-heading-group{display:flex;align-items:center;gap:8px;min-width:0}
.conversation-title{display:flex;align-items:center}
.conv-ico{width:20px;height:20px;border-radius:50%;background:#3b82f6;display:grid;place-items:center;font-size:11px;color:#fff}
.demo-agent-avatar{display:grid;place-items:center;flex:none;width:22px;height:22px;border-radius:8px;background:#07876a;color:white;font-weight:650;font-size:12px}
.demo-inspector-hero{display:grid;justify-items:center;gap:9px;margin:15px 0 12px}
.demo-inspector-hero .demo-agent-avatar{width:56px;height:56px;border-radius:17px;font-size:24px;box-shadow:var(--skin-shadow)}
.conversation-header-actions{margin-left:auto;display:flex;align-items:center;gap:2px}
.conversation-header-actions .ui-button{display:flex;align-items:center;justify-content:center}
.thread{position:relative;flex:1;overflow:auto;padding:6px 0 18px}
.thread-meta{display:flex;justify-content:center;align-items:center;gap:6px;margin:6px 0 4px;color:var(--openbot-text-secondary);font-size:12px}
.thread-meta .mini-av{width:16px;height:16px;border-radius:5px;background:#f5a524;display:grid;place-items:center;font-size:9px;color:#1a1206}
.thread-date{display:flex;justify-content:center;margin:10px 0 12px;color:var(--openbot-text-dim);font-size:11.5px}
.message-entry{display:flex;align-items:flex-end;gap:8px}
.message-entry+.message-entry{margin-top:10px}
.message-entry-user{justify-content:flex-end}
.ui-bubble{display:block;max-width:620px}
.ui-bubble-content{display:block}
.message-entry-user .ui-bubble-content{padding:10px 14px}
.message-attachment .thumb{width:132px;height:156px;border-radius:10px;background:#f5f5f0;
  box-shadow:0 8px 22px rgba(0,0,0,.42);padding:9px 9px 0;display:flex;flex-direction:column;gap:5px;overflow:hidden}
.message-attachment .thumb .h{font-size:5.5px;color:#23272b;font-weight:600;letter-spacing:.02em}
.message-attachment .thumb .ln{height:2px;border-radius:1px;background:#c3c5c0}
.message-attachment .thumb .ln.s{width:62%}
.message-attachment .thumb .ph{height:34px;border-radius:2px;background:linear-gradient(135deg,#b9bec4,#dfe3e6 50%,#aeb6bd)}
.unread-messages-jump{position:absolute;left:50%;bottom:6px;transform:translateX(-50%);display:flex;align-items:center;gap:6px;cursor:default}
/* 输入区 */
.composer-stack{flex:none;position:relative}
.composer{display:flex;flex-direction:column}
.composer-wrap{position:relative}.conversation-panel{position:relative}.composer[data-compact]{position:relative;display:grid;grid-template-columns:28px minmax(0,1fr) auto;align-items:center;gap:6px}
.composer-editor-surface{min-height:34px;display:flex;align-items:center;padding:0 8px}
.composer-primary-actions{display:flex;align-items:center;gap:2px;margin-top:2px}
.composer-primary-actions .ui-button{display:flex;align-items:center;gap:5px}
.composer-send{margin-left:auto;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--openbot-bg-control-active);font-size:13px}
.composer-add{display:grid;place-items:center;width:28px;height:28px}
.composer .context-meter-trigger{border-radius:999px}
.conversation-panel:has(.context-meter-popover) .unread-messages-jump{left:auto;right:22px;transform:none}
.context-meter{display:flex;align-items:center;gap:7px;cursor:default}
.context-meter-ring{width:13px;height:13px;border-radius:50%;background:conic-gradient(var(--openbot-accent) 34%,var(--openbot-border-grouped) 0)}
.context-meter-categories{display:flex;align-items:center;gap:3px}
.context-meter-swatch{width:12px;height:3px;border-radius:2px}
.context-meter-popover{position:absolute;left:22px;bottom:132px;z-index:30;width:392px;padding:14px 16px;display:flex;flex-direction:column;gap:9px}
.cm-head{display:flex;align-items:baseline;justify-content:space-between}
.cm-num{font-family:ui-monospace,SFMono-Regular,monospace;font-size:11.5px;color:var(--openbot-text-secondary)}
.cm-track{display:flex;gap:2px;height:5px;border-radius:3px;overflow:hidden;margin:2px 0 4px}
.cm-track i{display:block;height:100%}
.cm-row{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--openbot-text-secondary)}
.cm-row .sw{width:7px;height:7px;border-radius:50%;flex:none}
.cm-row .v{margin-left:auto;font-family:ui-monospace,monospace;font-variant-numeric:tabular-nums;color:var(--openbot-text-primary)}
.cm-row .p{width:40px;text-align:right;font-variant-numeric:tabular-nums;color:var(--openbot-text-dim)}
.cm-foot{display:flex;align-items:center;justify-content:space-between;margin-top:2px}
/* 右栏 */
.agent-dock-panel{width:276px;flex:none;display:flex;flex-direction:column;overflow:hidden}
.agent-dock-panel .tabs-bar{display:flex;align-items:center}
.agent-dock-panel-body{flex:1;overflow:auto}
.dock-screen{height:196px;position:relative;display:flex;flex-direction:column;gap:0;padding:0}
.dock-screen .bar{display:flex;align-items:center;gap:5px;height:20px;padding:0 8px;background:#1b1c1f;border-bottom:1px solid rgba(255,255,255,.06)}
.dock-screen .bar i{width:5px;height:5px;border-radius:50%;background:#5b5c61;display:block}
.dock-screen .shot{flex:1;background:
  repeating-linear-gradient(0deg,transparent 0 13px,rgba(255,255,255,.045) 13px 14px),
  radial-gradient(80% 120% at 20% 0%,#1d2735,#0e1116 70%);
  padding:10px;font-family:ui-monospace,monospace;font-size:8.5px;color:#8fa1b8;display:flex;flex-direction:column;gap:5px}
.dock-screen .shot b{color:#d7e2f0;font-weight:600}
.dock-caption{text-align:center;color:var(--openbot-text-dim);font-size:11.5px;margin:8px 0 14px}
.dock-sec{display:flex;align-items:center;gap:8px;margin:0 0 4px;font-size:13px;font-weight:500;color:var(--openbot-text-secondary)}
.dock-sec .plus{margin-left:auto;color:var(--openbot-text-dim);font-size:15px}
.routine-row{display:flex;align-items:flex-start;gap:10px;min-height:46px;padding:6px 0}
.routine-check{width:15px;height:15px;flex:none;border-radius:50%;border:1.4px solid #2ea36a;margin-top:3px;display:grid;place-items:center;color:#2ea36a;font-size:9px}
.routine-name{font-size:13.5px;color:var(--openbot-text-primary)}
.routine-sched{font-size:11.5px;color:var(--openbot-text-dim);margin-top:1px}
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
    "panel": '<rect x="3.6" y="4.6" width="16.8" height="14.8" rx="2.4"/><path d="M14.4 4.6v14.8"/>',
    "plus": '<path d="M12 5.5v13M5.5 12h13"/>',
    "send": '<path d="M12 19V6M6.5 11.5 12 6l5.5 5.5"/>',
}
def ic(name, w=16):
    return f'<svg class="ic" style="width:{w}px;height:{w}px"><use href="#i-{name}"/></svg>'

SYMS = '<svg style="display:none" xmlns="http://www.w3.org/2000/svg">' + "".join(
    f'<symbol id="i-{k}" viewBox="0 0 24 24">{v}</symbol>' for k, v in ICONS.items()) + "</svg>"

BOTS = [
    ("#ff5d8f", "质", "质量巡检", "浏览器兼容性检查已完成", "14:10", True),
    ("#2fd07a", "设", "界面设计", "深色主题预览已经更新", "13:45", False),
    ("#f5a524", "调", "项目调研", "整理了公开资料与适用场景", "12:30", False),
    ("#a855f7", "文", "文档助手", "完成了快速入门初稿", "11:20", False),
    ("#f0a020", "构", "构建助手", "正在检查发布产物", "10:05", False),
]

def agent_rows():
    out = []
    for color, glyph, name, summary, time, dot in BOTS:
        out.append(f'''<div class="agent-row"{' aria-current="true"' if name == '界面设计' else ''}>
        <span class="agent-row-avatar" style="background:{color}">{glyph}</span>
        <div class="agent-row-copy">
          <div class="agent-row-heading"><span class="agent-row-name">{escape(name)}</span>
            <span class="agent-row-time">{time}</span></div>
          <div class="agent-row-summary">{escape(summary)}</div>
        </div>
        {'<span class="agent-row-agent-status"></span>' if dot else ''}
      </div>''')
    out.append('''<div class="agent-row"><span class="agent-row-avatar" style="background:transparent;border:1px solid var(--openbot-border-grouped)">+</span><div class="agent-row-copy"><div class="agent-row-heading"><span class="agent-row-name">Plugins</span></div></div></div>''')
    return "\n".join(out)

ROUTINES = [
    ("桌面界面巡检", "每小时第 32 分钟"),
    ("主题预览构建", "工作日 08:00"),
    ("浏览器兼容性抽查", "工作日 17:00"),
    ("整理项目待办", "工作日 18:00"),
]

def routines():
    return "\n".join(f'''<div class="routine-row"><span class="routine-check">✓</span><div><div class="routine-name">{n}</div><div class="routine-sched">{s}</div></div></div>''' for n, s in ROUTINES)

def rail_html(attr):
    return f'''<nav class="window-rail" {attr}>
  <button type="button" class="skin-rail-toggle" aria-label="工作区导航"></button>
  <div class="window-rail-logo">{ic('bot', 18)}</div>
  <div class="window-rail-group">
    <button type="button" class="window-rail-button" aria-label="Bot" aria-current="page">{ic('bot')}</button>
    <button type="button" class="window-rail-button" aria-label="任务">{ic('task')}</button>
    <button type="button" class="window-rail-button" aria-label="工作流">{ic('flow')}</button>
    <button type="button" class="window-rail-button" aria-label="用量">{ic('usage')}</button>
    <button type="button" class="window-rail-button" aria-label="素材库">{ic('library')}</button>
    <button type="button" class="window-rail-button" aria-label="客户">{ic('client')}</button>
    <button type="button" class="window-rail-button" aria-label="更多">{ic('more')}</button>
  </div>
  <div class="window-rail-end">
    <div class="window-rail-group">
    <button type="button" class="window-rail-button window-rail-usage" aria-label="账号用量"><span class="window-rail-usage-ring" style="width:30px;height:30px;border-radius:50%;background:conic-gradient(#2ea36a 62%,rgba(255,255,255,.1) 0)"></span></button>
    <button type="button" class="window-rail-button" aria-label="媒体额度">{ic('credits')}</button>
    <button type="button" class="window-rail-button" aria-label="市场">{ic('market')}</button>
    <button type="button" class="window-rail-button" aria-label="帮助">{ic('help')}</button>
    <button type="button" class="window-rail-button window-rail-credits" aria-label="积分">{ic('credits')}<span class="rail-count" style="font-size:9px">10</span></button>
    <button type="button" class="window-rail-button" aria-label="设置">{ic('gear')}</button>
    </div>
    <div class="window-rail-server-slot">
      <button type="button" class="window-rail-button window-rail-server" data-skin-server-name="本地服务" aria-label="本地服务">{ic('server')}</button>
    </div>
  </div>
</nav>'''


POPOVER = '''
<div class="context-meter-popover">
  <div class="cm-head"><span class="context-meter-title">上下文占用明细</span><span class="cm-num">68,420 / 200,000</span></div>
  <div class="cm-track"><i style="flex:6.1;background:#8b7cf0"></i><i style="flex:56.5;background:#5b8cff"></i><i style="flex:28.3;background:#e0a44a"></i><i style="flex:9.1;background:#4ade80"></i></div>
  <div class="cm-row"><span class="sw" style="background:#8b7cf0"></span><span>系统指令与规则</span><span class="v">4,210</span><span class="p">6.1%</span></div>
  <div class="cm-row"><span class="sw" style="background:#5b8cff"></span><span>对话消息历史</span><span class="v">38,640</span><span class="p">56.5%</span></div>
  <div class="cm-row"><span class="sw" style="background:#e0a44a"></span><span>工具调用与输出</span><span class="v">19,370</span><span class="p">28.3%</span></div>
  <div class="cm-row"><span class="sw" style="background:#4ade80"></span><span>工作区与附件</span><span class="v">6,200</span><span class="p">9.1%</span></div>
  <div class="cm-foot"><span class="context-meter-footer">剩余可用 131.6k tokens</span><span class="context-meter-action">压缩上下文</span></div>
</div>'''

FRAME = '''
<svg style="display:none">{syms}</svg>
<div class="controller">
<div class="app-window" data-openbot-color-scheme="{scheme}">
  <div class="traffic"><i></i><i></i><i></i></div>
  <div class="app-frame{frame_extra}">
    <aside class="sidebar">
      <div class="sidebar-topbar"></div>
      <div class="sidebar-search-wrap"><button type="button" class="sidebar-search-trigger" aria-label="搜索"><span class="sidebar-search-placeholder">搜索</span></button><button type="button" class="ui-button sidebar-icon-button sidebar-new-button" aria-label="新建助手">{plus}</button></div>
      <button type="button" class="skin-bot-trigger" data-has-branches data-pinned aria-haspopup="menu">
        <span class="agent-avatar demo-agent-avatar">设</span><span class="skin-bot-name">界面设计</span>
        <span class="skin-bot-state">主会话</span>
      </button>
      {branches}
      <div class="sidebar-list">
        <div class="sidebar-section"><span>常用协作 Bot</span><span class="sidebar-section-chevron"></span></div>
        {rows}
      </div>
    </aside>
    <main class="conversation-panel">
      <header class="conversation-header">
        <div class="conversation-heading-group">
          <button type="button" class="ui-button conversation-title">
            <span class="agent-avatar demo-agent-avatar">设</span><span class="conversation-agent-name">界面设计</span>
          </button>
        </div>
        <div class="conversation-header-actions">
          <button type="button" class="ui-button header-panel-toggle" aria-label="设置">{gear}</button>
          <div class="provider-model-picker"><button type="button" class="provider-model-trigger">示例模型 · 标准</button></div>
        </div>
      </header>
      <div class="side-panel-toggle-slot"><button type="button" class="ui-button header-panel-toggle side-panel-toggle" aria-label="切换侧面板" aria-expanded="false">{panel}</button></div>
      <div class="thread">
        <div class="thread-meta">2 条协作消息 · 来自 <span class="mini-av">质</span> 质量巡检</div>
        <div class="thread-date">今天 08:06</div>
        <div class="message-entry message-entry-agent"><div class="ui-bubble"><div class="ui-bubble-content">我更新了深浅两套预览。可以分别检查导航抽屉、消息识别度和输入框间距。</div></div></div>
        <div class="message-entry message-entry-user"><div class="ui-bubble"><div class="ui-bubble-content">先看看分支切换和窄窗口布局。</div></div></div>
        <div class="message-entry message-entry-agent"><div class="ui-bubble"><div class="ui-bubble-content">可以从主头像打开话题，右下角仍可选择模型。压窄窗口时，占位文字会自动省略。</div></div></div>
        <div class="message-entry message-entry-user"><div class="message-attachment"><div class="thumb"><div class="h">布局草图</div><div class="ph"></div><div class="ln"></div><div class="ln s"></div><div class="ln"></div><div class="ln s"></div><div class="ln"></div><div class="ln"></div><div class="ln s"></div></div></div></div>
        <div class="unread-messages-jump">↓ 6 条新消息 ✕</div>
      </div>
      <div class="composer-wrap">
        {popover}
        <div class="skin-metrics" style="--skin-context-reserve: 180px"><span>生成速度 —</span></div>
        <div class="composer" data-compact>
          <button type="button" class="ui-button composer-button composer-add" aria-label="添加附件">{plus}</button>
          <div class="composer-editor-surface"><div class="composer-editor-placeholder">向 界面设计 发送消息…</div></div>
          <div class="composer-primary-actions">
            <button type="button" class="composer-button context-meter-trigger" aria-label="上下文 34% · 68.4k / 200k"><span class="context-meter-ring"></span></button>
            <button type="button" class="ui-button composer-send" aria-label="发送">{send}</button>
          </div>
        </div>
      </div>
    </main>
    <aside class="agent-dock-panel">
      <div class="demo-inspector-hero"><span class="demo-agent-avatar">设</span><strong>界面设计</strong></div>
      <div class="tabs-bar" role="tablist">
        <button type="button" role="tab" aria-selected="true">详情</button>
        <button type="button" role="tab" aria-selected="false">步骤</button>
        <button type="button" role="tab" aria-selected="false">历史</button>
        <button type="button" role="tab" aria-selected="false">画面</button>
      </div>
      <div class="agent-dock-panel-body">
        <div class="agent-dock-card" style="padding:0;margin-top:10px">
          <div class="remote-desktop-workspace" style="margin:0"><div class="dock-screen">
            <div class="bar"><i></i><i></i><i></i></div>
            <div class="shot"><b>桌面预览</b><span>主题切换 · 消息布局 · 导航抽屉</span><span>检查 1 · 两套配色</span><span>检查 2 · 键盘导航</span><span>检查 3 · 窄侧栏布局</span><span>示例内容</span></div>
          </div></div>
          <div class="dock-caption">界面设计的屏幕</div>
        </div>
        <div class="agent-dock-card" style="padding:0 0 4px">
          <div class="dock-sec">例程<span class="plus">+</span></div>
          {routines}
        </div>
      </div>
    </aside>
  </div>
  {rail}
</div>
</div>
'''

DEMO_CSS = '''<style>
.app-window>.window-rail{position:absolute;inset-block-end:0;inset-inline-start:0}
.sidebar{position:relative}
.skin-branch-popover{position:absolute!important;top:186px!important;left:12px!important;width:calc(100% - 24px);z-index:4}
.side-panel-toggle-slot{position:absolute;inset:6px 12px auto auto;display:flex}
.side-panel-toggle-slot .side-panel-toggle{display:flex;align-items:center;justify-content:center}
.thread .unread-messages-jump{left:auto;right:22px;transform:none}
.agent-dock-panel .tabs-bar{justify-content:center}
.agent-dock-panel .routine-row{padding:8px;margin-block:5px;border:1px solid var(--skin-ring);border-radius:10px;background:var(--skin-glass)}
</style>'''
BRANCHES = '''<div class="skin-branch-popover"><div class="agent-threads-menu">
  <div class="agent-threads-menu-list">
    <button type="button" class="agent-threads-menu-item" aria-current="true">皮肤评审</button>
    <button type="button" class="agent-threads-menu-item">任务拆分</button>
    <button type="button" class="agent-threads-menu-item">文章撰写</button>
  </div>
</div></div>'''

def page(scheme, rail_attr, caption, show_popover, skin):
    demo_css = DEMO_CSS
    block = FRAME.format(
        syms=SYMS, scheme=scheme, frame_extra="", rows=agent_rows(),
        gear=ic("gear"), panel=ic("panel"), plus=ic("plus"), send=ic("send"),
        popover=POPOVER if show_popover else "",
        branches=BRANCHES if scheme == "light" and 'open' in rail_attr else "",
        routines=routines(), rail=rail_html(rail_attr),
    )
    return f'''<!doctype html><html lang="zh" data-openbot-color-scheme="{scheme}"><head><meta charset="utf-8">
<title>OpenBot Skin · v5 · {caption}</title>
<style>{BASE}</style>
<style>{skin}</style>
{demo_css}
</head><body>
{block}
</body></html>'''

VARIANTS = {
    "v5-dark-closed.html": ("dark", 'data-demo="closed"', "深色 · 常态", True),
    "v5-dark-open.html": ("dark", 'data-demo="open"', "深色 · 抽屉展开", False),
    "v5-light-closed.html": ("light", 'data-demo="closed"', "浅色 · 常态", False),
    "v5-light-open.html": ("light", 'data-demo="open"', "浅色 · 抽屉和分支展开", False),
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
