<p align="center">
  <img src="docs/brand/logo.png" alt="ProjWall Logo" width="112" height="112">
</p>
<h1 align="center">ProjWall · Project Wall</h1>
<p align="center">Keep research projects and everyday work in one visible workspace.</p>
<p align="center"><a href="README.md">简体中文</a> · <b>English</b></p>
<p align="center">
  <a href="https://github.com/Deliver0/ProjWall/releases/latest"><img src="https://img.shields.io/github/v/release/Deliver0/ProjWall?label=release&amp;color=4C7287" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-4C7287" alt="MIT License"></a>
  <a href="https://github.com/Deliver0/ProjWall/actions/workflows/ci.yml"><img src="https://github.com/Deliver0/ProjWall/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>
<p align="center">
  <a href="https://github.com/Deliver0/ProjWall/releases/latest"><b>Download for Windows</b></a> ·
  <a href="#feature-showcase">Features</a> · <a href="#quick-start">Quick start</a> ·
  <a href="https://github.com/Deliver0/ProjWall/issues">Feedback</a>
</p>

---

I'm a PhD student juggling more research projects than I can comfortably keep track of. I asked AI to help me build this project wall, then gradually added the features I actually use day to day.

Development follows my own practical needs, with updates whenever time and new requirements allow. If it helps you too, feel free to use it and share ideas or problems in Issues.

ProjWall is a freeform workspace for research projects, everyday work, and progress. A **project** is **one card** on the canvas; a **task** is **one line of text inside a card**. A card can represent a research topic, slides for an advisor, mentoring junior students, or server administration. Your data stays in your own browser.

---

## What it does

- [Project canvas](#project-canvas): Arrange projects and everyday work freely, with cards of different sizes.
- [Focus mode](#focus-mode): When there is too much going on, bring the current priorities into view.
- [Flowcharts](#flowcharts): Map out a project's steps and see where to go next.
- [Calendar notes](#calendar-notes): Keep meetings, experiments, and deadlines on the calendar.
- [Countdown timer](#countdown-timer): Set aside a short stretch of focused time.
- [Four themes](#four-themes): Four visual styles are available, and contributions are welcome.
- [Data and backups](#data-and-backups): Save locally and export backups when needed.

---

## Feature showcase

### Project canvas

Arrange projects and everyday work freely, with cards of different sizes. Add tasks, nest them, mark them complete, or flag them as in progress. Use a small card for a short list and a larger one for a complex project, then arrange the canvas to suit your workflow.

![Project canvas with differently sized research and everyday-work cards](docs/images/overview.png)

---

### Focus mode

When there is too much going on, bring the current priorities into view. Focus mode hides the surrounding content and keeps only in-progress task text visible. Click a task to give it extra emphasis.

![Focus mode showing in-progress tasks](docs/images/focus.png)

---

### Flowcharts

Map out a project's steps and see where to go next. Every project has a flowchart: move nodes, add connections, and update task status. Long text wraps and node height adjusts automatically. Archived tasks remain available as historical nodes.

![Project flowchart with progress states and historical tasks](docs/images/flowchart.png)

---

### Calendar notes

Keep meetings, experiments, and deadlines on the calendar. Write directly into a date cell to record collaborator discussions, revision milestones, or other reminders.

![Calendar with research and everyday-work notes](docs/images/calendar.png)

---

### Countdown timer

Set aside a short stretch of focused time. Choose a duration, pause, and resume. Move or resize the timer card to keep it where you want it.

![Countdown timer alongside the project wall](docs/images/countdown.png)

---

### Four themes

These are the four themes currently available, and you're welcome to add more. Each image uses the same projects, tasks, and layout so the styles are easy to compare. New theme contributions are welcome through pull requests.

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
