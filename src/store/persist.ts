import { BACKUP_KEY, SCHEMA_VERSION, STORAGE_KEY } from '../domain/constants';
import type { BoardSnapshot, Project } from '../domain/types';
import { normalizeTheme } from '../domain/themes';
import { seedBoard } from './seed';

function normalizeSnapshot(data: any): BoardSnapshot {
  const base = seedBoard();
  const snap: BoardSnapshot = {
    schemaVersion: SCHEMA_VERSION,
    projects: Array.isArray(data?.projects) ? data.projects.map(normalizeProject) : base.projects,
    archives: Array.isArray(data?.archives) ? data.archives : [],
    viewport: data?.viewport ?? base.viewport,
    settings: {
      gridSnap: data?.settings?.gridSnap ?? true,
      focusMode: data?.settings?.focusMode ?? false,
      theme: normalizeTheme(data?.settings?.theme),
    },
    zOrder: data?.zOrder ?? {},
    calendar: data?.calendar && typeof data.calendar === 'object' ? data.calendar : {},
  };
  return snap;
}

/**
 * 旧数据没有 note 字段。这里补默认值而不是靠组件里 `?? ''` 兜底 ——
 * 一旦某处忘了兜底，Project 就变成「有时有 note 有时没有」的联合类型，
 * 很难排查。在入口统一成完整对象，后面就都能按必填处理。
 */
function normalizeProject(p: any): Project {
  return { ...p, note: typeof p?.note === 'string' ? p.note : '' };
}

export function loadBoard(): BoardSnapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return seedBoard();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return seedBoard();
    return normalizeSnapshot(parsed);
  } catch {
    try {
      const backup = localStorage.getItem(BACKUP_KEY);
      if (backup) return normalizeSnapshot(JSON.parse(backup));
    } catch {
      /* ignore */
    }
    return seedBoard();
  }
}

let timer: number | undefined;

export function saveBoard(snapshot: BoardSnapshot) {
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    try {
      const json = JSON.stringify(snapshot);
      const prev = localStorage.getItem(STORAGE_KEY);
      if (prev) localStorage.setItem(BACKUP_KEY, prev);
      localStorage.setItem(STORAGE_KEY, json);
    } catch (err) {
      console.error('[projwall] 保存失败', err);
    }
  }, 500);
}
