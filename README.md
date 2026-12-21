<p align="center"><img src="docs/brand/header-cn.svg" alt="ProjWall" width="531"></p>
<p align="center">把琐碎的项目和任务，放在一张看得见的墙上。</p>

---
<p align="center">
  <a href="https://github.com/Deliver0/ProjWall/releases/latest"><img src="https://img.shields.io/github/v/release/Deliver0/ProjWall?label=release&amp;color=4C7287" alt="Latest release" align="middle"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-4C7287" alt="MIT License" align="middle"></a>
  <a href="https://github.com/Deliver0/ProjWall/actions/workflows/ci.yml"><img src="https://github.com/Deliver0/ProjWall/actions/workflows/ci.yml/badge.svg" alt="CI" align="middle"></a>
</p>
<p align="center"><b>简体中文</b> · <a href="README_EN.md">English</a></p>

ProjWall 是一张可以自由摆放项目和任务的墙。这里的**项目**指画布上的**一个框**，**任务**就是框中的**一行文字**。本人刚博士入学，手上的课题、课程、杂活堆积，容易忘记每件事推进到了哪一步，让人头大。于是让 AI 帮我写了这个ProjWall，又陆续补上了一些自己平时会用到的功能。主要按自己的实际需求开发和完善，不定期更新。

---

## 快速安装｜把以下内容发给你的 AI

在 **Windows x64** 电脑上，把下面这句话复制给能联网、能操作本机的 AI 助手（如 Codex）。

```text
请先检查以下官方脚本，确认安全后用 PowerShell 在这台 Windows 电脑上安装并启动最新版 ProjWall，创建桌面快捷方式并告诉我结果： https://raw.githubusercontent.com/Deliver0/ProjWall/main/scripts/install-windows.ps1
```

[查看安装脚本](scripts/install-windows.ps1) · [手动下载 Windows 免安装版](https://github.com/Deliver0/ProjWall/releases/latest)

脚本会校验压缩包的 SHA-256，安装到 `%LOCALAPPDATA%\Programs\ProjWall` 下的版本目录，并打开浏览器。桌面上的 **ProjWall** 用于启动，**ProjWall - Stop** 用于停止。无需管理员权限或另装 Node.js。AI 助手可能会请你确认下载或执行操作。

升级前请先停止旧版。看板保存在原浏览器中，请沿用同一浏览器和地址。其他系统可按下方[快速启动](#快速启动)从源码运行。

---

## 能做什么

- [项目画布](#项目画布)：把不同项目和任务放在一张画布上。
- [流程图](#流程图)：给每个课题画一张流程图，可视化推进顺序。
- [聚焦模式](#聚焦模式)：把现在就要做的任务高亮，方便放副屏提示。
- [日历备注](#日历备注)：重要的 ddl 写到日历上。
- [倒计时](#倒计时)：紧急任务多 push 自己。
- [四种风格](#四种风格)：实现了四种风格，待扩展。

---

## 功能展示

### 项目画布

把不同阶段的课题和杂活放在一张画布上，自由安排每个项目框的位置和大小。项目中的任务支持 Tab 分级，推进中任务突出显示；完成任务可归档，归档后可查看、恢复；每个项目配备[流程图](#流程图)。

![项目画布：多种尺寸的课题与日常事务](docs/images/overview.png)

---

### 流程图

给每个项目画一张流程图，方便直观得规划做到哪一步、接下来做什么。点击项目框上的 <a href="#流程图"><img src="docs/brand/flow-icon.svg" width="16" height="16" alt="流程图按钮"></a> 按钮进入。项目中的一条任务对应流程图中的一个节点。

按住 Ctrl（macOS 用 ⌘）在流程图空白处拖框，再拖动任一选中节点即可整体移动。Delete 批量隐藏，Ctrl + Z 恢复上一批隐藏的节点。隐藏操作会保留项目中的任务。

![流程图：项目定位前的调研、数据可行性与多分支计划](docs/images/flowchart.png)

---

### Windows 免安装版快捷启动

在资源管理器中打开 %USERPROFILE%，创建 .projwall\shortcuts 文件夹，放入自己信任的 Windows 快捷方式（.lnk），再刷新页面。工具栏的“脚本”菜单会列出这些快捷方式。移除文件并刷新即可取消入口。默认没有任何快捷方式。快捷方式可以运行程序，请勿添加来源不明的文件。

---

### 聚焦模式

任务多了，先把当前要做的事挑出来。点击聚焦按钮（或 Ctrl + Shift + F），画布突出“推进中”的任务文字。点击进一步凸显某条任务。

![聚焦模式：只看推进中的任务](docs/images/focus.png)

---

### 倒计时

开个倒计时，赶 ddl 争分夺秒。

![聚焦模式下的倒计时：给当前任务留一段专注时间](docs/images/countdown.png)

---

### 日历备注

把重要事项、截止日期写到日历上。

![日历备注：按日期安排课题与日常工作](docs/images/calendar.png)


---

### 四种风格

<table>
  <tr>
    <td align="center" width="50%"><a href="docs/images/theme-soft.png"><img src="docs/images/theme-soft.png" alt="雾瓷拟态" width="100%"></a><br><sub><b>雾瓷拟态</b> · 浅蓝瓷面与柔和阴影</sub></td>
    <td align="center" width="50%"><a href="docs/images/theme-ink.png"><img src="docs/images/theme-ink.png" alt="墨白图形" width="100%"></a><br><sub><b>墨白图形</b> · 直角与灰墨色调</sub></td>
  </tr>
  <tr>
    <td align="center"><a href="docs/images/theme-blush.png"><img src="docs/images/theme-blush.png" alt="霞粉柔和" width="100%"></a><br><sub><b>霞粉柔和</b> · 浅粉表面与圆角</sub></td>
    <td align="center"><a href="docs/images/theme-glass.png"><img src="docs/images/theme-glass.png" alt="暮色玻璃" width="100%"></a><br><sub><b>暮色玻璃</b> · 深色背景与半透明表面</sub></td>
  </tr>
</table>

---

## 快速启动

需要 Node.js 22.12 或更新版本。

```sh
npm ci
npm run dev
```

打开终端显示的本地地址。不要通过双击 HTML 文件使用应用。

Windows 用户也可以使用维护者发布的免安装压缩包：完整解压后双击“启动项目墙.bat”。无需安装 Node.js。发布包应从本仓库的 Releases 获取。

启动失败时，先确认已完整解压 Windows x64 压缩包，且所在目录可写。若提示端口 4187 被占用，请先从旧版目录运行“停止项目墙.bat”。如果日志显示 `ProjWall ready` 但浏览器未打开，请手动访问 http://127.0.0.1:4187/ 。仍有问题时，请提供 `launcher.log` 末尾几行和窗口报错，先遮住用户名及个人路径。请勿上传运行状态文件。

**[下载 Windows 免安装版](https://github.com/Deliver0/ProjWall/releases/latest)** · [反馈问题或建议](https://github.com/Deliver0/ProjWall/issues)

---

## 操作

| 操作 | 方法 |
| --- | --- |
| 移动画布 | 拖动空白处 |
| 缩放画布 | 滚轮 |
| 调整任务层级 | Tab 缩进 / Shift + Tab 提升一级 |
| 多选项目 | Ctrl + 左键拖框，碰到即选中 |
| 移动整组 | 拖动任一选中项目的标题栏 |
| 取消选择 | Esc 或点击空白处 |
| 聚焦 | Ctrl + Shift + F |
| 撤销 / 重做 | Ctrl + Z / Ctrl + Shift + Z |
| 保存备份 | Ctrl + S |

---

## 构建与验证

```sh
npm run build
npm test
node node_modules/playwright-core/cli.js install chromium
npm run test:e2e
```

`npm run preview` 预览 `dist/`，正式部署将 `dist/` 放到静态托管服务即可。资源使用相对路径，支持子目录。CI 在 Linux 与 Windows 上执行测试和构建，并在 Linux 上验证浏览器交互。

Windows 维护者可运行 `npm run package:windows` 生成自带 Node.js 的分享包，输出到 `releases/`；打包器只能在 Windows 上使用。

文档截图可用 `npm run docs:images` 重新生成：它在隔离浏览器里加载虚构课题，不会读取你的日常看板数据。

---

## 目录

- `src/components/`：画布、项目卡片、任务、流程图与浮层。
- `src/domain/`：任务树、归档、流程图和几何计算。
- `src/store/`：Zustand 状态、撤销和本地持久化。
- `scripts/`：可移植浏览器检查及 Windows 分发打包。

欢迎通过 Issue 提建议或提交 PR，见 [贡献指南](CONTRIBUTING.md)、[行为准则](CODE_OF_CONDUCT.md)和[安全政策](SECURITY.md)。

---

## 许可与致谢

应用代码采用 [MIT](LICENSE)。字体保留各自 SIL OFL 许可证，第三方依赖保留原许可，见 [第三方说明](THIRD_PARTY_NOTICES.md)。React、Zustand、react-rnd 与 Lucide 支撑了本项目。视觉探索参考了 [Hallmark](https://github.com/Nutlope/hallmark)、[Impeccable](https://github.com/pbakaus/impeccable) 和 [Astryx](https://github.com/meta/astryx) 的公开设计资料，未引入其运行时组件。
