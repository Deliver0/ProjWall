import { create } from 'zustand';
import { temporal } from 'zundo';
import { normalizeTheme } from '../domain/themes';
import type { ThemeId } from '../domain/themes';
import { contentBounds, fitViewport } from '../domain/viewport';
import type {
  ArchivedItem,
  BoardSnapshot,
  CalendarNotes,
  ID,
  Project,
  Settings,
  Task,
  Viewport,
} from '../domain/types';
import {
  CANVAS_H,
  CANVAS_W,
  GRID,
  MAX_H,
  MAX_W,
  MIN_H,
  MIN_W,
  SCHEMA_VERSION,
} from '../domain/constants';
import * as outline from '../domain/outlineOps';
import { archiveProject as buildProjectArchive, archiveTask as buildTaskArchive, restoreProject, restoreTask } from '../domain/archiveOps';
import { clampGrid, clampToCanvas, nextZ, projectSlot } from '../domain/layoutPacker';
import { uid } from '../domain/id';
import { loadBoard, saveBoard } from './persist';
import { groupMoveDelta } from '../domain/projectSelection';

export interface UIState {
  z: Record<ID, number>;
  dragging: { kind: 'card' | 'task'; id: ID; projectId: ID } | null;
  overTrash: boolean;
  focusedTaskId: ID | null;
  emphasizedTaskIds: ReadonlySet<ID>;
  archiveOpen: boolean;
  calendarOpen: boolean;
  /** 打开流程图浮层的项目 id；null = 关闭。不进快照，刷新后默认关闭 */
  flowProjectId: ID | null;
  /** archiveId：归档操作，撤销 = 从归档池恢复；undo：真删除，撤销 = 回退一步历史 */
  toast: { id: string; text: string; archiveId?: ID; undo?: boolean } | null;
}

export interface BoardStore {
  projects: Project[];
  archives: ArchivedItem[];
  viewport: Viewport;
  settings: Settings;
  /** 日历备注，键是 YYYY-MM-DD */
  calendar: CalendarNotes;
  ui: UIState;

  createProject: (center: { x: number; y: number }) => ID | null;
  renameProject: (id: ID, title: string) => void;
  setProjectColor: (id: ID, color: string | null) => void;
  /** 长期备注。只在失焦/停顿后提交一次，避免每敲一个字都进撤销栈 */
  setProjectNote: (id: ID, note: string) => void;
  toggleCollapse: (id: ID) => void;
  commitGeometry: (id: ID, patch: Partial<Pick<Project, 'x' | 'y' | 'w' | 'h'>>) => void;
  moveProjects: (ids: ID[], delta: { x: number; y: number }) => void;
  bringToFront: (id: ID) => void;

  addTask: (projectId: ID, afterId?: ID | null) => ID;
  setTaskText: (projectId: ID, taskId: ID, text: string) => void;
  toggleDone: (projectId: ID, taskId: ID) => void;
  toggleActive: (projectId: ID, taskId: ID) => void;
  indentTask: (projectId: ID, taskId: ID) => void;
  outdentTask: (projectId: ID, taskId: ID) => void;
  moveTask: (projectId: ID, taskId: ID, parentId: ID | null, afterId: ID | null) => void;
  /** 把一条任务（连同子树）搬到另一个项目里 */
  moveTaskToProject: (
    fromProjectId: ID,
    taskId: ID,
    toProjectId: ID,
    parentId: ID | null,
    afterId: ID | null
  ) => void;
  focusTask: (taskId: ID | null) => void;
  toggleTaskEmphasis: (taskId: ID) => void;

  archiveTask: (projectId: ID, taskId: ID) => void;
  /** 真删除单条任务（连同子树）：不进归档池，只能靠 Ctrl+Z 找回 */
  deleteTask: (projectId: ID, taskId: ID) => void;
  archiveProject: (projectId: ID) => void;
  /** 真删除：不进归档池，只能靠 Ctrl+Z 找回 */
  deleteProject: (projectId: ID) => void;
  restoreArchive: (archiveId: ID) => void;
  purgeArchive: (archiveId: ID) => void;
  openArchive: (open: boolean) => void;
  openCalendar: (open: boolean) => void;
  /** 打开/关闭某个项目的流程图浮层（与日历、归档互斥，同时只显示一层） */
  openFlow: (id: ID | null) => void;
  /**
   * 流程图编辑器专用：把项目任务一次性对齐成「一个节点一条任务」。
   * 按 id 复用原任务的 createdAt / doneAt / activeAt，避免每次编辑都重置时间戳；
   * 保留已有任务的层级和顺序；新增节点作为根任务，归档快照不恢复。
   */
  syncFlowTasks: (
    projectId: ID,
    specs: Array<{ id: ID; text: string; done: boolean; active: boolean }>
  ) => void;
  /** 写某一天的备注。清空即删除该天，避免留下空字符串把「本月 N 条」算错 */
  setDayNote: (date: string, text: string) => void;

  setViewport: (v: Partial<Viewport>) => void;
  /** 把视图拉回「所有项目都看得见」的居中位置。漂远了找不回来时用 */
  fitView: () => void;
  toggleFocusMode: () => void;
  /** 换肤不进撤销栈：Ctrl+Z 只回退内容，不回退主题 */
  setTheme: (theme: ThemeId) => void;
  setDragging: (d: UIState['dragging']) => void;
  setOverTrash: (v: boolean) => void;
  showToast: (text: string, archiveId?: ID) => void;
  dismissToast: () => void;

  undo: () => void;
  redo: () => void;
  importSnapshot: (snap: BoardSnapshot) => void;
  resetAll: () => void;
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

function withProject(
  projects: Project[],
  id: ID,
  fn: (p: Project) => Project
): Project[] {
  return projects.map((p) => (p.id === id ? fn(p) : p));
}

function withTasks(projects: Project[], id: ID, fn: (tasks: Task[]) => Task[] | null): Project[] {
  return projects.map((p) => {
    if (p.id !== id) return p;
    const next = fn(p.tasks);
    if (!next) return p;
    return { ...p, tasks: next, updatedAt: Date.now() };
  });
}

const initial = loadBoard();

const creator = (set: any, get: () => BoardStore): BoardStore => ({
  projects: initial.projects,
  archives: initial.archives,
  viewport: initial.viewport,
  settings: initial.settings,
  calendar: initial.calendar ?? {},
  ui: {
    z: initial.zOrder ?? {},
    dragging: null,
    overTrash: false,
    focusedTaskId: null,
    emphasizedTaskIds: new Set<ID>(),
    archiveOpen: false,
    calendarOpen: false,
    flowProjectId: null,
    toast: null,
  },

  createProject: (center) => {
    const id = uid('prj');
    const { projects, viewport } = get();
    const { zoom } = viewport;
    const w = 344;
    const h = 280;
    const target = { x: center.x - w / 2, y: center.y - h / 2, w, h };
    const top = (document.querySelector('.toolbar')?.getBoundingClientRect().bottom ?? 48) + 8;
    const visible = {
      x: (8 - viewport.x) / zoom, y: (top - viewport.y) / zoom,
      w: (window.innerWidth - 16) / zoom, h: (window.innerHeight - top - 8) / zoom,
    };
    const canvas = { x: 0, y: 0, w: CANVAS_W, h: CANVAS_H };
    const slot = projectSlot(projects, target, visible) ?? projectSlot(projects, target, canvas)
      ?? projectSlot(projects, target, canvas, 0);
    if (!slot) {
      get().showToast('画布没有足够的空位，请先移动或归档项目');
      return null;
    }
    const { x, y } = slot;
    // 当前屏幕已满时只平移到刚好能看到新项目，保持缩放和旧项目坐标。
    const nextView = {
      zoom,
      x: clamp(viewport.x, 8 - x * zoom, window.innerWidth - 8 - (x + w) * zoom),
      y: clamp(viewport.y, top - y * zoom, window.innerHeight - 8 - (y + h) * zoom),
    };
    const now = Date.now();
    const project: Project = {
      id,
      title: '新项目',
      note: '',
      x,
      y,
      w,
      h,
      z: nextZ(projects),
      color: null,
      collapsed: false,
      createdAt: now,
      updatedAt: now,
      tasks: [],
    };
    set((s: BoardStore) => ({
      projects: [...s.projects, project],
      viewport: nextView,
      ui: { ...s.ui, z: { ...s.ui.z, [id]: nextZ(projects) } },
    }));
    return id;
  },

  renameProject: (id, title) =>
    set((s: BoardStore) => ({
      projects: withProject(s.projects, id, (p) => ({ ...p, title, updatedAt: Date.now() })),
    })),

  setProjectColor: (id, color) =>
    set((s: BoardStore) => ({
      projects: withProject(s.projects, id, (p) => ({ ...p, color, updatedAt: Date.now() })),
    })),

  setProjectNote: (id, note) =>
    set((s: BoardStore) => ({
      projects: withProject(s.projects, id, (p) =>
        p.note === note ? p : { ...p, note, updatedAt: Date.now() }
      ),
    })),

  toggleCollapse: (id) =>
    set((s: BoardStore) => ({
      projects: withProject(s.projects, id, (p) => ({ ...p, collapsed: !p.collapsed })),
    })),

  commitGeometry: (id, patch) =>
    set((s: BoardStore) => ({
      projects: withProject(s.projects, id, (p) => {
        const w = clamp(clampGrid(patch.w ?? p.w), MIN_W, MAX_W);
        const h = clamp(clampGrid(patch.h ?? p.h), MIN_H, MAX_H);
        const x = clampGrid(clampToCanvas(patch.x ?? p.x, w, CANVAS_W));
        const y = clampGrid(clampToCanvas(patch.y ?? p.y, h, CANVAS_H));
        return { ...p, x, y, w, h, updatedAt: Date.now() };
      }),
    })),

  moveProjects: (ids, delta) => {
    const selected = new Set(ids);
    const state = get();
    const d = groupMoveDelta(state.projects.filter(p => selected.has(p.id)), delta.x, delta.y);
    if (!d.x && !d.y) return;
    const now = Date.now();
    set((s: BoardStore) => ({
      projects: s.projects.map(p => selected.has(p.id)
        ? { ...p, x: p.x + d.x, y: p.y + d.y, updatedAt: now } : p),
    }));
  },

  bringToFront: (id) =>
    set((s: BoardStore) => ({
      ui: { ...s.ui, z: { ...s.ui.z, [id]: nextZ(s.projects.map((p) => ({ ...p, z: s.ui.z[p.id] ?? p.z }))) } },
    })),

  addTask: (projectId, afterId) => {
    const id = uid('tsk');
    set((s: BoardStore) => ({
      projects: withProject(s.projects, projectId, (p) => {
        const now = Date.now();
        let parentId: ID | null = null;
        let order = 1;
        if (afterId) {
          const after = p.tasks.find((t) => t.id === afterId);
          if (after) {
            parentId = after.parentId;
            order = after.order + 0.5;
          }
        } else {
          const roots = p.tasks.filter((t) => t.parentId === null);
          order = roots.length ? Math.max(...roots.map((r) => r.order)) + 1 : 1;
        }
        const t: Task = {
          id,
          projectId,
          parentId,
          order,
          text: '',
          done: false,
          doneAt: null,
          active: false,
          activeAt: null,
          createdAt: now,
        };
        return { ...p, tasks: outline.normalize([...p.tasks, t]), updatedAt: now };
      }),
    }));
    return id;
  },

  setTaskText: (projectId, taskId, text) =>
    set((s: BoardStore) => ({
      projects: withTasks(s.projects, projectId, (tasks) =>
        tasks.map((t) => (t.id === taskId ? { ...t, text } : t))
      ),
    })),

  toggleDone: (projectId, taskId) =>
    set((s: BoardStore) => ({
      projects: withTasks(s.projects, projectId, (tasks) => outline.toggleDone(tasks, taskId)),
    })),

  toggleActive: (projectId, taskId) =>
    set((s: BoardStore) => ({
      projects: withTasks(s.projects, projectId, (tasks) => outline.toggleActive(tasks, taskId)),
    })),

  indentTask: (projectId, taskId) =>
    set((s: BoardStore) => ({
      projects: withTasks(s.projects, projectId, (tasks) => outline.indent(tasks, taskId)),
    })),

  outdentTask: (projectId, taskId) =>
    set((s: BoardStore) => ({
      projects: withTasks(s.projects, projectId, (tasks) => outline.outdent(tasks, taskId)),
    })),

  moveTask: (projectId, taskId, parentId, afterId) =>
    set((s: BoardStore) => ({
      projects: withTasks(s.projects, projectId, (tasks) => outline.move(tasks, taskId, parentId, afterId)),
    })),

  // 跨项目搬运。两个项目要同时改，所以不能用 withTasks（它只认一个 id）。
  // zundo 的 partialize 覆盖了 projects，Ctrl+Z 能整体回退，Toast 也给「撤销」。
  moveTaskToProject: (fromProjectId, taskId, toProjectId, parentId, afterId) => {
    if (fromProjectId === toProjectId) return;
    const st = get();
    const src = st.projects.find((p) => p.id === fromProjectId);
    const dst = st.projects.find((p) => p.id === toProjectId);
    if (!src || !dst) return;

    const res = outline.transplant(src.tasks, dst.tasks, taskId, parentId, afterId, toProjectId);
    if (!res) return;

    const task = src.tasks.find((t) => t.id === taskId);
    const label = task?.text.trim() || '未命名任务';
    const childCount = outline.subtreeIds(src.tasks, taskId).length - 1;
    const now = Date.now();

    set((s: BoardStore) => ({
      projects: s.projects.map((p) => {
        if (p.id === fromProjectId) return { ...p, tasks: res.from, updatedAt: now };
        if (p.id === toProjectId) return { ...p, tasks: res.to, updatedAt: now };
        return p;
      }),
      ui: {
        ...s.ui,
        focusedTaskId: null,
        toast: {
          id: uid('toast'),
          text: childCount
            ? `已把「${label}」及 ${childCount} 个子任务移到「${dst.title}」`
            : `已把「${label}」移到「${dst.title}」`,
          undo: true,
        },
      },
    }));
  },

  focusTask: (taskId) => set((s: BoardStore) => ({ ui: { ...s.ui, focusedTaskId: taskId } })),

  toggleTaskEmphasis: (taskId) =>
    set((s: BoardStore) => {
      const emphasizedTaskIds = new Set(s.ui.emphasizedTaskIds);
      if (!emphasizedTaskIds.delete(taskId)) emphasizedTaskIds.add(taskId);
      return { ui: { ...s.ui, emphasizedTaskIds } };
    }),

  archiveTask: (projectId, taskId) => {
    const p = get().projects.find((x) => x.id === projectId);
    if (!p) return;
    const res = buildTaskArchive(p, taskId);
    if (!res) return;
    set((s: BoardStore) => ({
      projects: s.projects.map((x) => (x.id === projectId ? res.project : x)),
      archives: [res.item, ...s.archives],
      ui: {
        ...s.ui,
        focusedTaskId: null,
        toast: { id: uid('toast'), text: `已归档「${res.item.title}」`, archiveId: res.item.id },
      },
    }));
  },

  // 真删除任务：不生成归档条目，连同子树一起移除。
  // 和 deleteProject 一样靠 zundo 的 partialize（含 projects）保证 Ctrl+Z 能回来。
  deleteTask: (projectId, taskId) => {
    const p = get().projects.find((x) => x.id === projectId);
    const t = p?.tasks.find((x) => x.id === taskId);
    if (!p || !t) return;
    const childCount = outline.subtreeIds(p.tasks, taskId).length - 1;
    const label = t.text.trim() || '未命名任务';
    set((s: BoardStore) => ({
      projects: withTasks(s.projects, projectId, (tasks) => outline.removeSubtree(tasks, taskId)),
      ui: {
        ...s.ui,
        focusedTaskId: null,
        toast: {
          id: uid('toast'),
          text: childCount
            ? `已永久删除「${label}」及其 ${childCount} 个子任务`
            : `已永久删除「${label}」`,
          undo: true,
        },
      },
    }));
  },

  archiveProject: (projectId) => {
    const p = get().projects.find((x) => x.id === projectId);
    if (!p) return;
    const item = buildProjectArchive(p);
    set((s: BoardStore) => {
      const z = { ...s.ui.z };
      delete z[projectId];
      return {
        projects: s.projects.filter((x) => x.id !== projectId),
        archives: [item, ...s.archives],
        ui: {
          ...s.ui,
          z,
          toast: { id: uid('toast'), text: `已归档项目「${item.title}」`, archiveId: item.id },
        },
      };
    });
  },

  // 真删除：不生成归档条目，数据直接从 store 移除。
  // zundo 的 partialize 覆盖了 projects，所以 Ctrl+Z 仍然能找回来。
  deleteProject: (projectId) => {
    const p = get().projects.find((x) => x.id === projectId);
    if (!p) return;
    set((s: BoardStore) => {
      const z = { ...s.ui.z };
      delete z[projectId];
      return {
        projects: s.projects.filter((x) => x.id !== projectId),
        ui: {
          ...s.ui,
          z,
          focusedTaskId: null,
          toast: { id: uid('toast'), text: `已永久删除「${p.title}」`, undo: true },
        },
      };
    });
  },

  restoreArchive: (archiveId) => {
    const item = get().archives.find((a) => a.id === archiveId);
    if (!item) return;
    let projects = get().projects;
    projects = item.kind === 'project' ? restoreProject(projects, item) : restoreTask(projects, item);
    const z = { ...get().ui.z };
    for (const p of projects) if (!(p.id in z)) z[p.id] = nextZ(projects);
    set((s: BoardStore) => ({
      projects,
      archives: s.archives.filter((a) => a.id !== archiveId),
      ui: { ...s.ui, z, toast: { id: uid('toast'), text: `已恢复「${item.title}」` } },
    }));
  },

  purgeArchive: (archiveId) =>
    set((s: BoardStore) => ({ archives: s.archives.filter((a) => a.id !== archiveId) })),

  openArchive: (open) => set((s: BoardStore) => ({ ui: { ...s.ui, archiveOpen: open } })),

  openCalendar: (open) =>
    set((s: BoardStore) => ({
      ui: {
        ...s.ui,
        calendarOpen: open,
        archiveOpen: open ? false : s.ui.archiveOpen,
        flowProjectId: open ? null : s.ui.flowProjectId,
      },
    })),

  openFlow: (id) =>
    set((s: BoardStore) => ({
      ui: {
        ...s.ui,
        flowProjectId: id,
        calendarOpen: id ? false : s.ui.calendarOpen,
        archiveOpen: id ? false : s.ui.archiveOpen,
      },
    })),

  syncFlowTasks: (projectId, specs) =>
    set((s: BoardStore) => ({
      projects: withProject(s.projects, projectId, (p) => {
        const now = Date.now();
        // 合并语义：以已有任务为基准，specs 只更新/新增，不删除未在 specs 中的任务。
        // 流程图包括历史快照，但归档任务不能经由节点同步恢复到活动项目。
        const archivedIds = new Set(s.archives.filter((a) => a.sourceProjectId === projectId).flatMap((a) =>
          a.payload.kind === 'task' ? [a.payload.task, ...a.payload.subtree] : a.payload.tasks
        ).map((t) => t.id));
        const map = new Map(p.tasks.map((t) => [t.id, t]));
        specs.forEach((sp, i) => {
          const old = map.get(sp.id);
          if (!old && archivedIds.has(sp.id)) return;
          const done = sp.done;
          const active = sp.active && !done;
          map.set(sp.id, {
            id: sp.id,
            projectId,
            parentId: old?.parentId ?? null,
            order: old?.order ?? p.tasks.length + i + 1,
            text: sp.text,
            done,
            doneAt: done ? old?.doneAt ?? now : null,
            active,
            activeAt: active ? old?.activeAt ?? now : null,
            createdAt: old?.createdAt ?? now,
          });
        });
        const tasks = Array.from(map.values()).sort((a, b) => a.order - b.order);
        return { ...p, tasks, updatedAt: now };
      }),
    })),

  setDayNote: (date, text) =>
    set((s: BoardStore) => {
      const v = text.trim();
      if ((s.calendar[date] ?? '') === v) return s;
      const calendar = { ...s.calendar };
      if (v) calendar[date] = v;
      else delete calendar[date];
      return { calendar };
    }),

  setViewport: (v) => set((s: BoardStore) => ({ viewport: { ...s.viewport, ...v } })),

  fitView: () =>
    set((s: BoardStore) => ({
      // 视口尺寸每帧现取，不做缓存 —— 窗口刚被拉过时缓存值是旧的，
      // 算出来的居中位置会偏。这个动作本来就只在你点按钮时才跑一次。
      viewport: fitViewport(contentBounds(s.projects), {
        w: window.innerWidth,
        h: window.innerHeight,
      }),
    })),

  toggleFocusMode: () =>
    set((s: BoardStore) => ({ settings: { ...s.settings, focusMode: !s.settings.focusMode } })),

  setTheme: (theme) =>
    set((s: BoardStore) =>
      s.settings.theme === theme ? s : { settings: { ...s.settings, theme } }
    ),

  setDragging: (d) => set((s: BoardStore) => ({ ui: { ...s.ui, dragging: d } })),

  setOverTrash: (v) => set((s: BoardStore) => ({ ui: { ...s.ui, overTrash: v } })),

  showToast: (text, archiveId) =>
    set((s: BoardStore) => ({ ui: { ...s.ui, toast: { id: uid('toast'), text, archiveId } } })),

  dismissToast: () => set((s: BoardStore) => ({ ui: { ...s.ui, toast: null } })),

  undo: () => (useBoard as any).temporal.getState().undo(),
  redo: () => (useBoard as any).temporal.getState().redo(),

  importSnapshot: (snap) => {
    // 导入的 JSON 可能来自旧版本（没有 note 字段），统一补默认值
    const projects = (snap.projects ?? []).map((p) => ({ ...p, note: p.note ?? '' }));
    const z: Record<ID, number> = {};
    projects.forEach((p) => (z[p.id] = p.z));
    const settings: Settings = {
      gridSnap: snap.settings?.gridSnap ?? true,
      focusMode: snap.settings?.focusMode ?? false,
      theme: normalizeTheme(snap.settings?.theme),
    };
    set(() => ({
      projects,
      archives: snap.archives ?? [],
      viewport: snap.viewport ?? { x: 40, y: 20, zoom: 1 },
      settings,
      calendar: snap.calendar ?? {},
      ui: {
        z,
        dragging: null,
        overTrash: false,
        focusedTaskId: null,
        emphasizedTaskIds: new Set<ID>(),
        archiveOpen: false,
        calendarOpen: false,
        flowProjectId: null,
        toast: { id: uid('toast'), text: '已导入备份' },
      },
    }));
  },

  resetAll: () => {
    localStorage.clear();
    window.location.reload();
  },
});

export const useBoard = create<BoardStore>()(
  temporal(creator as any, {
    limit: 50,
    partialize: (state: BoardStore) => ({
      projects: state.projects,
      archives: state.archives,
      calendar: state.calendar,
    }),
    equality: (a: any, b: any) =>
      a.projects === b.projects && a.archives === b.archives && a.calendar === b.calendar,
  } as any) as any
);

useBoard.subscribe((state: BoardStore) => {
  saveBoard({
    schemaVersion: SCHEMA_VERSION,
    projects: state.projects,
    archives: state.archives,
    viewport: state.viewport,
    settings: state.settings,
    zOrder: state.ui.z,
    calendar: state.calendar,
  });
});

export const selectProject = (id: ID) => (s: BoardStore) => s.projects.find((p) => p.id === id);

/** 当前看板快照。导出/保存备份都从这里取，避免各处各拼一份字段漏掉。 */
export function currentSnapshot(): BoardSnapshot {
  const s = useBoard.getState();
  return {
    schemaVersion: SCHEMA_VERSION,
    projects: s.projects,
    archives: s.archives,
    viewport: s.viewport,
    settings: s.settings,
    zOrder: s.ui.z,
    calendar: s.calendar,
  };
}
