import { nanoid } from 'nanoid';
import type { ArchivedItem, ID, Project, Task } from './types';
import { childrenOf, leafStats, subtreeIds } from './outlineOps';
import { findFreeSlot, nextZ } from './layoutPacker';

/** 从根到自身的文本路径 */
export function pathOf(tasks: Task[], id: ID): string[] {
  const out: string[] = [];
  let cur: Task | undefined = tasks.find((t) => t.id === id);
  let guard = 0;
  while (cur && guard++ < 50) {
    out.unshift(cur.text);
    const pid = cur.parentId;
    cur = pid ? tasks.find((t) => t.id === pid) : undefined;
  }
  return out;
}

export function archiveTask(
  project: Project,
  taskId: ID
): { project: Project; item: ArchivedItem } | null {
  const task = project.tasks.find((t) => t.id === taskId);
  if (!task) return null;
  const ids = new Set(subtreeIds(project.tasks, taskId));
  const subtree = project.tasks.filter((t) => ids.has(t.id));
  const remaining = project.tasks.filter((t) => !ids.has(t.id));
  const stats = leafStats(subtree);
  const path = pathOf(project.tasks, taskId).slice(0, -1);

  return {
    project: { ...project, tasks: remaining, updatedAt: Date.now() },
    item: {
      id: `arc_${nanoid(10)}`,
      kind: 'task',
      archivedAt: Date.now(),
      sourceProjectId: project.id,
      sourceProjectTitle: project.title,
      title: task.text || '未命名任务',
      payload: { kind: 'task', task, path, subtree },
      stats,
    },
  };
}

export function archiveProject(project: Project): ArchivedItem {
  return {
    id: `arc_${nanoid(10)}`,
    kind: 'project',
    archivedAt: Date.now(),
    sourceProjectId: project.id,
    sourceProjectTitle: project.title,
    title: project.title || '未命名项目',
    payload: { kind: 'project', project, tasks: project.tasks },
    stats: leafStats(project.tasks),
  };
}

function emptyProject(title: string, w = 320, h = 280): Project {
  const now = Date.now();
  return {
    id: `prj_${nanoid(10)}`,
    title,
    note: '',
    x: 0,
    y: 0,
    w,
    h,
    z: 1,
    color: null,
    collapsed: false,
    createdAt: now,
    updatedAt: now,
    tasks: [],
  };
}

export function restoreProject(projects: Project[], item: ArchivedItem): Project[] {
  if (item.payload.kind !== 'project') return projects;
  const src = item.payload.project;
  const slot = findFreeSlot(projects, src.w, src.h);
  const exists = projects.some((p) => p.id === src.id);
  const id = exists ? `prj_${nanoid(10)}` : src.id;
  const restored: Project = {
    ...src,
    id,
    x: slot.x,
    y: slot.y,
    z: nextZ(projects),
    collapsed: false,
    updatedAt: Date.now(),
    tasks: src.tasks.map((t) => ({ ...t, projectId: id })),
  };
  return [...projects, restored];
}

export function restoreTask(projects: Project[], item: ArchivedItem): Project[] {
  if (item.payload.kind !== 'task') return projects;
  const { task, subtree } = item.payload;
  let list = projects;
  let target = list.find((p) => p.id === item.sourceProjectId);

  if (!target) {
    const p = emptyProject(item.sourceProjectTitle || '已恢复');
    const slot = findFreeSlot(list, p.w, p.h);
    target = { ...p, x: slot.x, y: slot.y, z: nextZ(list) };
    list = [...list, target];
  }

  const parentExists = !!task.parentId && target.tasks.some((t) => t.id === task.parentId);
  const parentId = parentExists ? task.parentId : null;
  const group = childrenOf(target.tasks, parentId);
  const baseOrder = group.length ? Math.max(...group.map((g) => g.order)) : 0;

  const restored = subtree.map((t, i) => ({
    ...t,
    projectId: target!.id,
    parentId: t.id === task.id ? parentId : t.parentId,
    order: t.id === task.id ? baseOrder + 1 : t.order + baseOrder,
    createdAt: t.createdAt || Date.now() + i,
  }));

  return list.map((p) =>
    p.id === target!.id
      ? { ...p, tasks: [...p.tasks, ...restored], updatedAt: Date.now() }
      : p
  );
}
