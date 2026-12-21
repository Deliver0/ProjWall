<p align="center"><img src="docs/brand/header-en.svg" alt="ProjWall" width="655"></p>
<p align="center">Bring scattered projects and tasks onto one visible wall.</p>

---
<p align="center">
  <a href="https://github.com/Deliver0/ProjWall/releases/latest"><img src="https://img.shields.io/github/v/release/Deliver0/ProjWall?label=release&amp;color=4C7287" alt="Latest release" align="middle"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-4C7287" alt="MIT License" align="middle"></a>
  <a href="https://github.com/Deliver0/ProjWall/actions/workflows/ci.yml"><img src="https://github.com/Deliver0/ProjWall/actions/workflows/ci.yml/badge.svg" alt="CI" align="middle"></a>
</p>
<p align="center"><a href="README.md">简体中文</a> · <b>English</b></p>

I've just started my PhD, and research projects, courses, and everyday work are already piling up. It's easy to forget how far each task has progressed, and keeping track of everything gets overwhelming. I asked AI to help me build this project wall, then gradually added features I actually use. Development follows my practical needs, with updates whenever time and new requirements allow.

ProjWall is a freeform workspace for research projects, everyday work, and progress. A **project** is **one card** on the canvas; a **task** is **one line of text inside a card**. A card can represent a research topic, slides for an advisor, mentoring junior students, or server administration. Your data stays in your own browser.

---

## Quick install | Send this to your AI assistant

On **Windows x64**, copy this prompt into an assistant such as Codex with internet access and permission to run local commands.

```text
Install and launch the latest stable ProjWall on this Windows PC, create desktop shortcuts and report the result. Review this official installer before running it in PowerShell: https://raw.githubusercontent.com/Deliver0/ProjWall/main/scripts/install-windows.ps1
```

[Review the installer](scripts/install-windows.ps1) · [Download the Windows portable ZIP](https://github.com/Deliver0/ProjWall/releases/latest)

The script checks the archive's SHA-256, installs into a version folder under `%LOCALAPPDATA%\Programs\ProjWall`, and opens your browser. Use **ProjWall** to start and **ProjWall - Stop** to stop. No administrator privileges or separate Node.js installation are required. Your assistant may ask for download or execution approval.

Stop the previous version before upgrading. Keep using the same browser and address to access your local data. On other systems, see [Quick start](#quick-start) to run from source.

---

## What it does

- [Project canvas](#project-canvas): Arrange projects and everyday work freely, with cards of different sizes.
- [Flowcharts](#flowcharts): Map out a project's steps and see where to go next.
- [Focus mode](#focus-mode): When there is too much going on, bring the current priorities into view.
- [Calendar notes](#calendar-notes): Keep meetings, experiments, and deadlines on the calendar.
- [Countdown timer](#countdown-timer): Set aside a short stretch of focused time.
- [Four themes](#four-themes): Four visual styles are available, and contributions are welcome.
- [Data and backups](#data-and-backups): Save locally and export backups when needed.

---

## Feature showcase

### Project canvas

Arrange projects and everyday work freely, with cards of different sizes. Use Tab to organize task levels. In-progress tasks stand out; completed tasks can be archived, reviewed, and restored. Every project has a flowchart with one node per task. Open it with the <a href="#flowcharts"><img src="docs/brand/flow-icon.svg" width="16" height="16" alt="Flowchart button"></a> button on the project card; see [Flowcharts](#flowcharts).

![Project canvas with differently sized research and everyday-work cards](docs/images/overview.png)

---

### Flowcharts

Map out a project's steps and see where to go next. Every project has a flowchart: move nodes, add connections, and update task status. Long text wraps and node height adjusts automatically. Archived tasks remain available as historical nodes.

Hold Ctrl (⌘ on macOS) and drag on empty space to select nodes. Drag a selected node to move the group. Delete hides the selection without deleting tasks. Ctrl + Z restores the last hidden group.

![Research planning flowchart with literature review, data feasibility, and branching next steps](docs/images/flowchart.png)

---

### Windows portable shortcuts

Create %USERPROFILE%\.projwall\shortcuts and add only trusted Windows shortcuts (.lnk). Refresh to see them under 脚本 in the toolbar. Remove files and refresh to disable them. The menu is hidden by default. Shortcuts can run programs, so never add untrusted files.

---

### Focus mode

When there is too much going on, bring the current priorities into view. Focus mode hides the surrounding content and keeps in-progress task text and the enabled countdown timer visible. Click a task to give it extra emphasis.

![Focus mode showing in-progress tasks](docs/images/focus.png)

---

### Calendar notes

Keep meetings, experiments, and deadlines on the calendar. Write directly into a date cell to record collaborator discussions, revision milestones, or other reminders.

![Calendar with research and everyday-work notes](docs/images/calendar.png)

---

### Countdown timer

Set aside a short stretch of focused time. The timer stays visible in focus mode. Choose a duration, pause, and resume. Move or resize the timer card to keep it where you want it.

![Countdown timer in focus mode](docs/images/countdown.png)

---

### Four themes

These are the four themes currently available, and you're welcome to add more.

<table>
  <tr>
    <td align="center" width="50%"><a href="docs/images/theme-soft.png"><img src="docs/images/theme-soft.png" alt="Soft Porcelain" width="100%"></a><br><sub><b>Soft Porcelain</b> · Pale blue surfaces and gentle shadows</sub></td>
    <td align="center" width="50%"><a href="docs/images/theme-ink.png"><img src="docs/images/theme-ink.png" alt="Graphic Ink" width="100%"></a><br><sub><b>Graphic Ink</b> · Square corners and muted ink tones</sub></td>
  </tr>
  <tr>
    <td align="center"><a href="docs/images/theme-blush.png"><img src="docs/images/theme-blush.png" alt="Soft Blush" width="100%"></a><br><sub><b>Soft Blush</b> · Pink surfaces and rounded corners</sub></td>
    <td align="center"><a href="docs/images/theme-glass.png"><img src="docs/images/theme-glass.png" alt="Dusk Glass" width="100%"></a><br><sub><b>Dusk Glass</b> · Dark backgrounds and translucent surfaces</sub></td>
  </tr>
</table>

---

## Quick start

**[Download the Windows portable version](https://github.com/Deliver0/ProjWall/releases/latest)** · [Report a problem or suggest an idea](https://github.com/Deliver0/ProjWall/issues)

On 64-bit Windows, extract the entire release archive and double-click `启动项目墙.bat` to launch. The runtime is included, so Node.js does not need to be installed separately. Use `停止项目墙.bat` to stop the local server.

If startup fails, fully extract the Windows x64 ZIP into a writable local folder. If port 4187 is in use, stop the old copy from its original folder. If the log says `ProjWall ready`, open http://127.0.0.1:4187/ manually. For support, share the last lines of `launcher.log` and the console error with personal paths removed. Keep server state files private.

For development or other platforms, install Node.js 22.12 or newer:

```sh
npm ci
npm run dev
```

Open the local URL printed in the terminal. Run the application through a local server rather than opening the HTML file directly.

---

## Data and backups

Projects, tasks, archives, and calendar notes are stored in the current browser's localStorage. They do not automatically sync with anyone else. Use the Save button regularly, and export a backup before changing devices, switching browsers, or clearing site data. Use Import to restore a backup.

Different domains, ports, and browsers have separate storage. Manual flowchart positions and connections are stored separately and are currently **not included in the board JSON backup**. Flowcharts can still be regenerated from task content.

This is a personal tool. Real-time collaboration, cloud sync, full mobile interaction, and cross-device synchronization of manual flowchart layouts are not currently supported.

---

## Shortcuts

| Action | How |
| --- | --- |
| Pan the canvas | Drag an empty area |
| Zoom | Mouse wheel |
| Adjust task hierarchy | Tab to indent / Shift + Tab to outdent |
| Select multiple projects | Ctrl + drag a rectangle; touching a card selects it |
| Move selected projects | Drag the header of any selected card |
| Clear selection | Esc or click an empty area |
| Toggle focus mode | Ctrl + Shift + F |
| Undo / redo | Ctrl + Z / Ctrl + Shift + Z |
| Save a backup | Ctrl + S |

---

## Build and checks

```sh
npm run build
npm test
node node_modules/playwright-core/cli.js install chromium
npm run test:e2e
```

Run `npm run preview` to preview `dist/`, or deploy `dist/` to static hosting. Relative asset paths support deployment in a subdirectory. CI runs tests and builds on Linux and Windows, with browser checks on Linux.

Windows maintainers can run `npm run package:windows` to build a portable archive with an included Node.js runtime. Output goes to `releases/`; this packaging command is Windows-only.

Run `npm run docs:images` to regenerate the screenshots in an isolated browser using fictional projects. It does not read your everyday browser profile or board data.

---

## Project structure

- `src/components/`: canvas, project cards, tasks, flowcharts, and panels.
- `src/domain/`: task trees, archives, flowcharts, and geometry calculations.
- `src/store/`: Zustand state, undo history, and local persistence.
- `scripts/`: portable browser checks and Windows packaging.

Contributions and feedback are welcome. See the [contribution guide](CONTRIBUTING.md), [code of conduct](CODE_OF_CONDUCT.md), and [security policy](SECURITY.md).

---

## License and acknowledgments

Application code is available under the [MIT license](LICENSE). Fonts keep their SIL OFL licenses, and dependencies retain their original licenses; see [third-party notices](THIRD_PARTY_NOTICES.md). The project uses React, Zustand, react-rnd, and Lucide. Visual exploration drew inspiration from public design materials in [Hallmark](https://github.com/Nutlope/hallmark), [Impeccable](https://github.com/pbakaus/impeccable), and [Astryx](https://github.com/meta/astryx), without adding their runtime components.
