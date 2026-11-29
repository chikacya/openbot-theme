# OpenBot Skin

适用于 macOS 的 OpenBot 桌面皮肤，通过本机 CDP 为官方应用的主窗口添加样式。v4 包含可收起的底部导航、深浅配色、紧凑输入框，以及常驻的上下文和生成速度栏。

目前在 OpenBot 0.81.1 上进行过真机验证。主题依赖客户端界面结构，升级后应复测布局和原生交互。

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

原图标冷启动接力参考了船板的 Antigravity 主题补丁。项目以本机侧载使用的 OpenBot 为目标。 [OpenBot](https://github.com/nightly-labs/openbot) · [船板的 Antigravity 主题补丁](https://github.com/Anarcadia/chuanban-antigravity-theme-patch)
