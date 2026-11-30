# OpenBot Skin

本项目通过用户级 LaunchAgent 和本机 CDP 为 macOS 版 OpenBot 侧载 v4 皮肤。安装、卸载、维护命令见 [README](README.md)。

- `openbot-skin.mjs` 是 Node.js 入口。依赖 Node.js 22+ 和 macOS 自带工具。
- `openbot-grokbot-skin-v4.css` 是运行时皮肤。优先沿用原生控件和数据，保持键盘导航及会话行为。
- `preview/build.py` 用虚构数据生成预览。运行 `python3 preview/build.py` 后，产物在 `preview/dist/`。
- 历史草稿、从客户端导出的样式和真机记录留在本地 `.local/`。Git 中只保存项目源码、文档和虚构预览素材。
- 改动后运行 `node --check openbot-skin.mjs`。若更改注入或布局，另行验证受影响的真机状态，区分注入、刷新和冷启动。
- 兼容性记录以实际测试为准。当前真机基线为 OpenBot 0.81.1。
- Windows 适配使用 `openbot-skin-windows.mjs`，当前真机基线为 OpenBot 0.81.2。Windows 侧沿用 macOS CSS，改动集中在进程发现、CDP 和启动托管。
