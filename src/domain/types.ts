import type { ThemeId } from './themes';

export type ID = string;

export interface Task {
  id: ID;
  projectId: ID;
  parentId: ID | null;
  order: number;
  text: string;
  done: boolean;
  doneAt: number | null;
  active: boolean;
  activeAt: number | null;
  createdAt: number;
}

export interface Project {
  id: ID;
  title: string;
  /** 长期备注：不属于任何一条任务，写项目层面的背景/结论/待确认项 */
  note: string;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  color: string | null;
  collapsed: boolean;
  createdAt: number;
  updatedAt: number;
  tasks: Task[];
}

export type ArchivePayload =
  | { kind: 'project'; project: Project; tasks: Task[] }
  | { kind: 'task'; task: Task; path: string[]; subtree: Task[] };

export interface ArchivedItem {
  id: ID;
  kind: 'project' | 'task';
  archivedAt: number;
  sourceProjectId: ID;
  sourceProjectTitle: string;
  title: string;
  payload: ArchivePayload;
  stats: { total: number; done: number; active: number };
}

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export interface Settings {
  gridSnap: boolean;
  focusMode: boolean;
  /** 四种主题；旧备份主题在读盘与导入时通过 normalizeTheme 迁移。 */
  theme: ThemeId;
}

/**
 * 日历备注：键是本地日期 `YYYY-MM-DD`，值是当天那格里的文字。
 * 用 Record 而不是数组，因为「某天有没有备注」是最高频的查询，
 * 数组得每次遍历一遍。
 */
export type CalendarNotes = Record<string, string>;

export interface BoardSnapshot {
  schemaVersion: number;
  projects: Project[];
  archives: ArchivedItem[];
  viewport: Viewport;
  settings: Settings;
  zOrder: Record<ID, number>;
  calendar: CalendarNotes;
}
