# ProjWall · 项目墙

本人在读博士，手上的课题太多，经常忙不过来，也容易忘记每件事推进到了哪一步。于是让 AI 帮我写了这个项目墙，又陆续补上了一些自己平时会用到的功能。

主要按自己的实际需求开发和完善，不定期更新。觉得顺手的话，欢迎拿去用；有问题或建议也可以提 Issue。

ProjWall 就是一张可以自由摆放的项目墙：把课题、任务和推进状态放在一起，打开就能看见。数据留在自己的浏览器里。

![ProjWall 通用示例](docs/images/overview.png)

## 能做什么

- 自由拖动、缩放项目卡片；Ctrl 拖框多选，拖任一选中项目标题栏整体移动。
- 层级任务、完成勾选、推进标记、撤销和重做。
- 聚焦模式只显示推进中任务，支持点击强调。
- 每个项目自动生成可编辑流程图，包含已归档任务；长文字换行并自动调整节点高度。
- 日历备注、倒计时、归档恢复；墨白、霞粉、暮色玻璃、雾瓷四种主题。
- 数据保存在当前浏览器；支持 JSON 备份与导入。无账号、无应用后端、无默认遥测。

## 看看实际效果

下面的截图来自实际运行的应用，使用的都是虚构示例，不含个人课题数据。

### 课题多了，先把当前要做的事挑出来

打开聚焦后，画布只留下“推进中”的任务文字。点一下还可以强调某条任务，避免面对一整墙清单时不知道先做哪件事。

![聚焦：只看推进中的任务](docs/images/focus.png)

### 给每个课题画一张流程图

每个项目都有流程图入口。可以移动节点、添加连线、修改任务状态；长文字会换行，节点高度也会跟着调整。归档过的任务仍能作为历史节点查看。

![流程图：研究步骤、推进状态与归档历史](docs/images/flowchart.png)

### 把组会、实验节点和截止日期写到日历上

日历格子里可以直接写备注，适合记录组会、实验安排和需要提醒自己的事。

![日历：按日期记录实验与组会安排](docs/images/calendar.png)

### 忙不过来时，先专心做一小段时间

倒计时可以设定时长、暂停、继续；卡片也能拖动和调整大小，放到自己看得顺眼的位置。

![倒计时：给当前任务留一段专注时间](docs/images/countdown.png)

### 几个课题一起挪，不必一个个拖

按住 Ctrl 拖出选框，碰到的项目就会被选中。松开后拖任一选中项目的标题栏，整组一起移动；一次撤销也能把整组移回去。

![多选：Ctrl 框选多个项目并整体移动](docs/images/multiselect.png)

### 做完的先收起来，需要时还能找回来

任务和项目可以归档、搜索、恢复。归档与永久删除分开，整理画布时不用把历史工作一起丢掉。

![归档：保留历史任务并支持恢复](docs/images/archive.png)

<details>
<summary>另外三种风格：霞粉柔和、暮色玻璃、雾瓷拟态</summary>

![霞粉柔和](docs/images/theme-blush.png)
![暮色玻璃](docs/images/theme-glass.png)
![雾瓷拟态](docs/images/theme-soft.png)

</details>

## 快速启动

需要 Node.js 22.12 或更新版本。

```sh
npm ci
npm run dev
```

打开终端显示的本地地址。不要通过双击 HTML 文件使用应用。

Windows 用户也可以使用维护者发布的免安装压缩包：完整解压后双击“启动项目墙.bat”。无需安装 Node.js。发布包应从本仓库的 Releases 获取。

**[下载 Windows 免安装版](https://github.com/Deliver0/ProjWall/releases/latest)** · [反馈问题或建议](https://github.com/Deliver0/ProjWall/issues)

## 数据与备份

项目、任务、归档和日历存于当前电脑当前浏览器的 localStorage；不会自动同步给其他人。请定期点击顶部“保存”。换浏览器、换设备或清理站点数据前，先保存备份，再用“导入”恢复。

不同域名、端口和浏览器拥有独立存储。流程图节点位置与连线另外保存在本地，当前 JSON 看板备份不包含这些手动布局；任务内容仍可重新生成流程图。

当前是个人工具，尚不支持多人实时协作、云端同步、移动端完整交互或流程图手动布局跨设备同步。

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

## 目录

- `src/components/`：画布、项目卡片、任务、流程图与浮层。
- `src/domain/`：任务树、归档、流程图和几何计算。
- `src/store/`：Zustand 状态、撤销和本地持久化。
- `scripts/`：可移植浏览器检查及 Windows 分发打包。

欢迎通过 Issue 提建议或提交 PR，见 [贡献指南](CONTRIBUTING.md)、[行为准则](CODE_OF_CONDUCT.md)和[安全政策](SECURITY.md)。

## 许可与致谢

应用代码采用 [MIT](LICENSE)。字体保留各自 SIL OFL 许可证，第三方依赖保留原许可，见 [第三方说明](THIRD_PARTY_NOTICES.md)。React、Zustand、react-rnd 与 Lucide 支撑了本项目。视觉探索参考了 [Hallmark](https://github.com/Nutlope/hallmark)、[Impeccable](https://github.com/pbakaus/impeccable) 和 [Astryx](https://github.com/meta/astryx) 的公开设计资料，未引入其运行时组件。
