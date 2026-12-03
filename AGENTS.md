# OpenBot Skin

本项目为 macOS 和 Windows 版 OpenBot 侧载 v5 浮空玻璃皮肤。用户操作见 [英文 README](README.md) 和 [中文 README](README.zh-CN.md)，修改安装和启动流程时同步两份说明。

- `install.sh` 和 `install.ps1` 从 GitHub 下载主题并调用 `setup.mjs`。跨平台安装入口依赖 Node.js 22+。`openbot-skin.mjs` 管理 macOS LaunchAgent，并提供共用 CDP 注入逻辑。
- `openbot-grokbot-skin-v4.css` 保留原运行时文件名以支持直接升级。分支切换、上下文浮层和工作区抽屉复用原生控件和数据。
- `preview/build.py` 用虚构数据生成预览。运行 `python3 preview/build.py` 后，产物在 `preview/dist/`。
- 历史草稿、从客户端导出的样式和真机记录留在本地 `.local/`。Git 中只保存项目源码、文档和虚构预览素材。
- 改动脚本后对受影响的 `.mjs` 文件运行 `node --check`。若更改注入或布局，另行验证受影响的真机状态，区分注入、刷新和冷启动。
- 每次改动后都评估性能影响，并在交付时说明结论、依据和未测范围。涉及频繁交互、渲染、事件监听、轮询或启动开销时，按影响范围做修改前后的对比。
- 兼容性记录以实际测试为准。当前真机基线为 OpenBot 0.81.1。
- Windows 适配使用 `openbot-skin-windows.mjs`，当前真机基线为 OpenBot 0.82.0。Windows 侧沿用 macOS CSS，改动集中在进程发现、CDP 和启动托管。注入器只在 OpenBot 缺少调试端口时启动进程创建事件订阅，附着后不轮询；载荷未变化时 `refresh` 不重启注入器。快捷方式启动和 OpenBot 自动更新都会产生不带调试参数的会话，注入器会抢在用户操作前把一分钟内启动的实例带参数重启一次，运行更久的实例只尝试正常关闭，不强制结束。注入器日志由脚本自己追加写入 `injector.log`，不要用启动参数重定向 stdout 到同一文件。
