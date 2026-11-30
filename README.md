# OpenBot Theme

这是一个面向 macOS 版 [OpenBot](https://github.com/nightly-labs/openbot) 的第三方注入主题，视觉参考 Grok Bot UI。它通过本机 CDP 加载皮肤，提供深浅配色、可收起的底部导航和紧凑的聊天输入区。

已在 OpenBot 0.81.1（macOS）验证。客户端升级后，主题可能需要适配界面变化。

## Windows 安装与卸载

Windows 侧适配针对 OpenBot 0.81.2，沿用同一份主题 CSS 和页面逻辑。需要 Node.js 22 或更新版本、安装在 `%LOCALAPPDATA%\Programs\OpenBot` 的官方客户端。

```powershell
node openbot-skin-windows.mjs install
node openbot-skin-windows.mjs verify
node openbot-skin-windows.mjs verify --reload
node openbot-skin-windows.mjs refresh
node openbot-skin-windows.mjs uninstall
```

安装会注册当前用户的登录计划任务。守护进程发现普通冷启动时，会尝试正常关闭新实例，然后用随机回环调试端口启动并注入。运行中的会话、启用后台常驻的客户端以及需要用户确认退出的客户端继续运行。

启用后台常驻时，从系统托盘菜单退出 OpenBot，然后运行 `node openbot-skin-windows.mjs launch` 启动主题会话。卸载后，如果 OpenBot 仍在托盘运行，从托盘退出后用原图标启动即可关闭本次会话的调试端口。

`verify` 检查当前窗口，`verify --reload` 刷新并等待守护进程重新挂载。修改主题后运行 `refresh`。主题文件和注入器日志位于 `%APPDATA%\OpenBot Skin\`。

## 界面预览

**深色 · 抽屉收起**

![OpenBot 深色主题预览](docs/images/dark.png)

**浅色 · 抽屉展开**

![OpenBot 浅色主题预览](docs/images/light.png)

预览使用虚构数据。

## 安装与卸载

需要 Node.js 22 或更新版本，以及安装在 `/Applications/OpenBot.app` 的官方客户端。进入项目目录后运行：

```sh
node openbot-skin.mjs install
```

日常从原版 **OpenBot** 图标启动。用户级 LaunchAgent 在登录后运行，发现普通冷启动时会请求刚启动的实例正常退出，再用随机回环调试端口启动并注入。已经运行的普通会话保持运行，直到下次退出并打开。窗口刷新时会自动重新注入。

```sh
node openbot-skin.mjs verify
node openbot-skin.mjs uninstall
```

`verify` 检查当前主窗口是否注入。卸载会移除用户级后台服务和皮肤文件，有正在运行的注入会话时会恢复普通启动。官方应用包保留，官方更新由原版客户端处理。皮肤文件和日志位于 `~/Library/Application Support/OpenBot Skin/`。

## 开发与预览

- [openbot-skin.mjs](openbot-skin.mjs) 管理 LaunchAgent、冷启动接力、CDP 注入和会话指标。
- [openbot-grokbot-skin-v4.css](openbot-grokbot-skin-v4.css) 提供注入的 v4 样式。
- [preview/build.py](preview/build.py) 使用 Python 3 标准库，生成含虚构数据的深浅色预览。

```sh
node --check openbot-skin.mjs
python3 preview/build.py
```

打开 `preview/dist/` 里任一生成的 HTML 即可查看。预览覆盖深浅配色和底栏开合；原生弹窗、输入及键盘顺序需在客户端复测。修改皮肤后再次运行 `install`，已连接 CDP 的窗口会重新加载。

上下文用量来自客户端，缺少数据时显示 `—`。速度以 `≈ tok/s` 标出，根据收到的输出文字估算，停流后保留当前会话的最近一次读数。

## 参考

原图标启动接力参考了船板的 Antigravity 主题补丁。 [船板的 Antigravity 主题补丁](https://github.com/Anarcadia/chuanban-antigravity-theme-patch)
