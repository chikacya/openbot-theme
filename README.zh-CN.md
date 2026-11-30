# OpenBot Theme

[English](README.md)

这是为 [OpenBot](https://github.com/nightly-labs/openbot) 制作的第三方主题，视觉参考 Grok Bot UI。主题提供深浅配色、可收起的导航，以及显示上下文用量和估算生成速度的紧凑输入区。

主题通过本机 Chrome DevTools Protocol（CDP）加载。官方应用文件保持原样，OpenBot 仍由官方客户端自行更新。

## 界面预览

| 深色 · 导航收起 | 浅色 · 导航展开 |
| --- | --- |
| ![深色主题预览](docs/images/dark.png) | ![浅色主题预览](docs/images/light.png) |

预览使用虚构数据。

## 安装

1. 安装 [Node.js 22 或更新版本](https://nodejs.org/en/download)和官方 OpenBot 桌面客户端。请使用对应系统的默认安装位置。

   | 系统 | OpenBot 安装位置 | 已验证的 OpenBot 版本 |
   | --- | --- | --- |
   | macOS | `/Applications/OpenBot.app` | 0.81.1 |
   | Windows | `%LOCALAPPDATA%\Programs\OpenBot\OpenBot.exe` | 0.81.2 |

2. [下载主题 ZIP](https://github.com/chikacya/openbot-theme/archive/refs/heads/main.zip) 并解压。
3. macOS 打开**终端**，Windows 打开 **PowerShell**。用 `cd` 进入解压后的 `openbot-theme-main` 文件夹，运行一键安装命令。

   ```sh
   node setup.mjs
   ```

脚本会自动选择对应系统的安装器，并注册当前用户的后台服务。OpenBot 更新后如果界面有变化，主题可能需要适配。

## macOS 启动

如果安装时 OpenBot 已经打开，先按 **⌘Q** 完全退出，再从「应用程序」或 Dock 点击原来的 **OpenBot** 图标。首次启动时，窗口可能会短暂关闭再打开以加载主题。之后继续使用原图标即可。

## Windows 启动

如果安装时 OpenBot 已经在运行，先从系统托盘菜单退出。然后从开始菜单或桌面使用原来的 **OpenBot** 快捷方式启动。

如果开启了「后台常驻」，或完全退出后正常重开仍没有加载主题，从系统托盘退出 OpenBot，再在主题目录运行：

```powershell
node setup.mjs launch
```

开启后台常驻后，从托盘重新打开当前会话时会保留主题。完全退出 OpenBot 后，再运行这条命令即可。

## 验证、更新和卸载

在主题目录里运行下列命令。

| 操作 | 命令 |
| --- | --- |
| 在 OpenBot 打开时检查主题是否加载 | `node setup.mjs verify` |
| 刷新 OpenBot 窗口并检查主题是否重新加载 | `node setup.mjs verify --reload` |
| 从更新后的文件重新安装 | `node setup.mjs update` |
| 卸载主题并移除登录时启动的后台服务 | `node setup.mjs uninstall` |

更新前先下载并解压最新版 ZIP。如果用 Git 克隆安装，先运行 `git pull`。Windows 上卸载后如果 OpenBot 仍在托盘运行，从托盘退出并用原快捷方式重新启动，即可关闭主题会话的调试端口。

macOS 的主题文件和日志位于 `~/Library/Application Support/OpenBot Skin/`，Windows 位于 `%APPDATA%\OpenBot Skin\`。

## 开发

- [setup.mjs](setup.mjs) 自动选择对应系统的安装器。
- [openbot-skin.mjs](openbot-skin.mjs) 管理 macOS LaunchAgent，并提供共用的 CDP 注入和聊天指标逻辑。
- [openbot-skin-windows.mjs](openbot-skin-windows.mjs) 管理 Windows 登录计划任务与启动流程。
- [openbot-grokbot-skin-v4.css](openbot-grokbot-skin-v4.css) 是两端共用的样式文件。

运行 `python3 preview/build.py`，静态预览会生成在 `preview/dist/`。上下文用量来自 OpenBot，缺少数据时显示 `—`。生成速度按流式输出估算，以 `≈ tok/s` 显示。

原图标启动流程参考了[船板的 Antigravity 主题补丁](https://github.com/Anarcadia/chuanban-antigravity-theme-patch)。
