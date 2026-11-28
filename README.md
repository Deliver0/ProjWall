<p align="center">
  <img src="docs/brand/logo.png" alt="ProjWall Logo" width="112" height="112">
</p>
<h1 align="center">ProjWall · 项目墙</h1>
<p align="center">把课题与杂活，放在一张看得见的项目墙上。</p>
<p align="center"><b>简体中文</b> · <a href="README_EN.md">English</a></p>
<p align="center">
  <a href="https://github.com/Deliver0/ProjWall/releases/latest"><img src="https://img.shields.io/github/v/release/Deliver0/ProjWall?label=release&amp;color=4C7287" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-4C7287" alt="MIT License"></a>
  <a href="https://github.com/Deliver0/ProjWall/actions/workflows/ci.yml"><img src="https://github.com/Deliver0/ProjWall/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>
<p align="center">
  <a href="https://github.com/Deliver0/ProjWall/releases/latest"><b>下载免安装版</b></a> ·
  <a href="#功能展示">功能展示</a> · <a href="#快速启动">快速启动</a> ·
  <a href="https://github.com/Deliver0/ProjWall/issues">反馈与建议</a>
</p>

---

本人在读博士，手上的课题太多，经常忙不过来，也容易忘记每件事推进到了哪一步。于是让 AI 帮我写了这个项目墙，又陆续补上了一些自己平时会用到的功能。

主要按自己的实际需求开发和完善，不定期更新。觉得顺手的话，欢迎拿去用；有问题或建议也可以提 Issue。

ProjWall 就是一张可以自由摆放的项目墙，把课题、杂活和推进状态放在一起，打开就能看见。这里的**项目**指画布上的**一个框**，**任务**就是框中的**一行文字**。一个框既可以放一个研究课题，也可以放给导师做 PPT、带师弟师妹、服务器管理等事情。数据留在自己的浏览器里。

---

## 能做什么

- [项目画布](#项目画布)：把不同阶段的课题和杂活放在一张画布上，自由安排每个项目框的位置和大小。
- [聚焦模式](#聚焦模式)：课题多了，先把当前要做的事挑出来。
- [流程图](#流程图)：给每个课题画一张流程图，看看做到哪一步、接下来做什么。
- [日历备注](#日历备注)：把组会、实验节点和截止日期写到日历上。
- [倒计时](#倒计时)：忙不过来时，先专心做一小段时间。
- [四种风格](#四种风格)：目前实现了四种风格，欢迎大家继续扩展。
- [数据与备份](#数据与备份)：数据保存在自己的浏览器里，需要时保存备份、导入恢复。

---

## 功能展示

### 项目画布

把不同阶段的课题和杂活放在一张画布上，自由安排每个项目框的位置和大小。项目框里可以添加任务、设置层级、勾选完成或标记推进中。短清单用小框，复杂课题用大框，排成自己看着顺手的样子。

![项目画布：多种尺寸的课题与日常事务](docs/images/overview.png)

---

### 聚焦模式

课题多了，先把当前要做的事挑出来。打开聚焦后，画布只留下“推进中”的任务文字。点一下还可以强调某条任务，避免面对一整墙清单时不知道先做哪件事。

![聚焦模式：只看推进中的任务](docs/images/focus.png)

---

### 流程图

给每个课题画一张流程图，看看做到哪一步、接下来做什么。每个项目都有流程图入口。可以移动节点、添加连线、修改任务状态；长文字会换行，节点高度也会跟着调整。归档过的任务仍能作为历史节点查看。

![流程图：课题步骤、推进状态与历史节点](docs/images/flowchart.png)

---

### 日历备注

把组会、实验节点和截止日期写到日历上。日历格子里可以直接写备注，适合记录合作沟通、返修节点和需要提醒自己的事。

![日历备注：按日期安排课题与日常工作](docs/images/calendar.png)

---

### 倒计时

忙不过来时，先专心做一小段时间。倒计时可以设定时长、暂停、继续；卡片也能拖动和调整大小，放到自己看得顺眼的位置。

![倒计时：给当前任务留一段专注时间](docs/images/countdown.png)

---

### 四种风格

这是目前实现的四种风格，欢迎大家扩展。下面四张图使用同一组项目、任务和布局，便于比较不同风格的实际效果。也欢迎通过 PR 带来自己喜欢的新风格。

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

**[下载 Windows 免安装版](https://github.com/Deliver0/ProjWall/releases/latest)** · [反馈问题或建议](https://github.com/Deliver0/ProjWall/issues)

---

## 数据与备份

项目、任务、归档和日历存于当前电脑当前浏览器的 localStorage；不会自动同步给其他人。请定期点击顶部“保存”。换浏览器、换设备或清理站点数据前，先保存备份，再用“导入”恢复。

不同域名、端口和浏览器拥有独立存储。流程图节点位置与连线另外保存在本地，当前 JSON 看板备份不包含这些手动布局；任务内容仍可重新生成流程图。

当前是个人工具，尚不支持多人实时协作、云端同步、移动端完整交互或流程图手动布局跨设备同步。

---

## 操作

| 操作 | 方法 |
| --- | --- |
| 移动画布 | 拖动空白处 |
| 缩放画布 | 滚轮 |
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
