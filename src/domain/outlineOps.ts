import type { ID, Task } from './types';
import { MAX_DEPTH } from './constants';

export const byOrder = (a: Task, b: Task) => a.order - b.order;

export interface FlatRow {
  task: Task;
  depth: number;
}

export function childrenOf(tasks: Task[], parentId: ID | null): Task[] {
  return tasks.filter((t) => t.parentId === parentId).sort(byOrder);
}

export function roots(tasks: Task[]): Task[] {
  return childrenOf(tasks, null);
}

/** 深度优先展开为可见行，depth 从 0 开始 */
export function flatten(tasks: Task[]): FlatRow[] {
  const out: FlatRow[] = [];
  const walk = (parentId: ID | null, depth: number) => {
    for (const t of childrenOf(tasks, parentId)) {
      out.push({ task: t, depth });
      walk(t.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}

/** 层级：根节点为 0 */
export function levelOf(tasks: Task[], id: ID): number {
  let level = 0;
  let cur = tasks.find((t) => t.id === id);
  while (cur?.parentId) {
    level += 1;
    cur = tasks.find((t) => t.id === cur!.parentId);
    if (level > 50) break;
  }
  return level;
}

export function descendantIds(tasks: Task[], id: ID): ID[] {
  const out: ID[] = [];
  const stack: ID[] = [id];
  while (stack.length) {
    const cur = stack.pop()!;
    for (const t of tasks) {
      if (t.parentId === cur) {
        out.push(t.id);
        stack.push(t.id);
      }
    }
  }
  return out;
}

export function subtreeIds(tasks: Task[], id: ID): ID[] {
  return [id, ...descendantIds(tasks, id)];
}

/** 每个父节点组内重新编号为 1..n，避免浮点精度漂移 */
export function normalize(tasks: Task[]): Task[] {
  const groups = new Map<ID | null, Task[]>();
  for (const t of tasks) {
    const arr = groups.get(t.parentId);
    if (arr) arr.push(t);
    else groups.set(t.parentId, [t]);
  }
  const orderMap = new Map<ID, number>();
  for (const arr of groups.values()) {
    arr.sort(byOrder);
    arr.forEach((t, i) => orderMap.set(t.id, i + 1));
  }
  return tasks.map((t) => (orderMap.get(t.id) === t.order ? t : { ...t, order: orderMap.get(t.id)! }));
}

/** Tab 缩进：成为上一个同级节点的最后一个子节点 */
export function indent(tasks: Task[], id: ID): Task[] | null {
  const t = tasks.find((x) => x.id === id);
  if (!t) return null;
  const sibs = childrenOf(tasks, t.parentId);
  const i = sibs.findIndex((s) => s.id === id);
  if (i <= 0) return null;
  const prev = sibs[i - 1];
  if (levelOf(tasks, prev.id) + 1 > MAX_DEPTH - 1) return null;
  const next = tasks.map((x) =>
    x.id === id ? { ...x, parentId: prev.id, order: Number.MAX_SAFE_INTEGER } : x
  );
  return normalize(next);
}

/** Shift+Tab 反缩进：提升一级，紧跟原父节点之后 */
export function outdent(tasks: Task[], id: ID): Task[] | null {
  const t = tasks.find((x) => x.id === id);
  if (!t || t.parentId === null) return null;
  const p = tasks.find((x) => x.id === t.parentId);
  if (!p) return null;
  const next = tasks.map((x) => (x.id === id ? { ...x, parentId: p.parentId, order: p.order + 0.5 } : x));
  return normalize(next);
}

export function move(
  tasks: Task[],
  id: ID,
  parentId: ID | null,
  afterId: ID | null
): Task[] | null {
  const t = tasks.find((x) => x.id === id);
  if (!t) return null;
  if (parentId === id) return null;
  if (parentId && descendantIds(tasks, id).includes(parentId)) return null;

  const rest = tasks.filter((x) => x.id !== id);
  const moved: Task = { ...t, parentId };
  const group = childrenOf(rest, parentId);
  let index = afterId ? group.findIndex((g) => g.id === afterId) + 1 : 0;
  if (afterId && index === 0) index = group.length;
  group.splice(index, 0, moved);
  const orderMap = new Map<ID, number>(group.map((g, i) => [g.id, i + 1]));

  const out = [...rest, moved].map((x) =>
    orderMap.has(x.id) ? { ...x, order: orderMap.get(x.id)! } : x
  );
  return normalize(out);
}

/**
 * 跨项目搬运：把 id 的整棵子树从 fromTasks 摘下来，挂到 toTasks 的 parentId 之下。
 *
 * 子树内部结构原样保留，只改两处：根节点的 parentId / order，以及全部节点的 projectId。
 * order 取「afterId 与它的下一个兄弟之间」的中间值，交给 normalize 重新编号，
 * 避免每次插入都整体重排一遍。
 */
export function transplant(
  fromTasks: Task[],
  toTasks: Task[],
  id: ID,
  parentId: ID | null,
  afterId: ID | null,
  toProjectId: ID
): { from: Task[]; to: Task[] } | null {
  const root = fromTasks.find((t) => t.id === id);
  if (!root) return null;
  // 目标父节点必须真实存在于目标项目里，否则挂上去就是孤儿节点
  if (parentId && !toTasks.some((t) => t.id === parentId)) return null;

  const ids = new Set(subtreeIds(fromTasks, id));
  const nodes = fromTasks.filter((t) => ids.has(t.id));
  const from = fromTasks.filter((t) => !ids.has(t.id));

  const group = childrenOf(toTasks, parentId);
  let order: number;
  if (afterId) {
    const i = group.findIndex((g) => g.id === afterId);
    if (i < 0) order = group.length ? group[group.length - 1].order + 1 : 1;
    else {
      const a = group[i];
      const b = group[i + 1];
      order = b ? (a.order + b.order) / 2 : a.order + 1;
    }
  } else {
    // 没有锚点就插到最前。减 1 可能变负数，normalize 会重新编号成 1..n
    order = group.length ? group[0].order - 1 : 1;
  }

  const moved = nodes.map((t) =>
    t.id === id
      ? { ...t, projectId: toProjectId, parentId, order }
      : { ...t, projectId: toProjectId }
  );

  return { from: normalize(from), to: normalize([...toTasks, ...moved]) };
}

function syncAncestors(tasks: Task[], parentId: ID | null, now: number): Task[] {
  let out = tasks;
  let cur = parentId;
  let guard = 0;
  while (cur && guard++ < 50) {
    const node = out.find((x) => x.id === cur);
    if (!node) break;
    const kids = childrenOf(out, cur);
    const allDone = kids.length > 0 && kids.every((k) => k.done);
    if (node.done !== allDone) {
      out = out.map((x) =>
        x.id === cur ? { ...x, done: allDone, doneAt: allDone ? now : null } : x
      );
    }
    cur = node.parentId;
  }
  return out;
}

/** 勾选/取消勾选，向下级联，向上同步父节点 */
export function toggleDone(tasks: Task[], id: ID): Task[] {
  const t = tasks.find((x) => x.id === id);
  if (!t) return tasks;
  const value = !t.done;
  const now = Date.now();
  const ids = new Set(subtreeIds(tasks, id));
  let out = tasks.map((x) =>
    ids.has(x.id) ? { ...x, done: value, doneAt: value ? now : null } : x
  );
  out = syncAncestors(out, t.parentId, now);
  return out;
}

export function toggleActive(tasks: Task[], id: ID): Task[] {
  const t = tasks.find((x) => x.id === id);
  if (!t) return tasks;
  return tasks.map((x) =>
    x.id === id ? { ...x, active: !x.active, activeAt: !x.active ? Date.now() : null } : x
  );
}

export function removeSubtree(tasks: Task[], id: ID): Task[] {
  const ids = new Set(subtreeIds(tasks, id));
  return tasks.filter((t) => !ids.has(t.id));
}

export function leafStats(tasks: Task[]) {
  const parents = new Set(tasks.map((t) => t.parentId).filter(Boolean) as ID[]);
  const leaves = tasks.filter((t) => !parents.has(t.id));
  const total = leaves.length;
  const done = leaves.filter((t) => t.done).length;
  const active = tasks.filter((t) => t.active).length;
  return { total, done, active };
}

export interface DropTarget {
  parentId: ID | null;
  afterId: ID | null;
}

/** 由「插入到第 index 行之前 + 目标层级 depth」推导出 parentId / afterId */
export function resolveDrop(rows: FlatRow[], index: number, depth: number): DropTarget {
  const i = Math.max(0, Math.min(index, rows.length));
  const prev = i > 0 ? rows[i - 1] : null;
  const maxDepth = prev ? prev.depth + 1 : 0;
  const d = Math.max(0, Math.min(depth, maxDepth));

  if (d === 0) {
    let afterId: ID | null = null;
    for (let k = i - 1; k >= 0; k--) {
      if (rows[k].depth === 0) {
        afterId = rows[k].task.id;
        break;
      }
    }
    return { parentId: null, afterId };
  }

  let parentId: ID | null = null;
  for (let k = i - 1; k >= 0; k--) {
    if (rows[k].depth === d - 1) {
      parentId = rows[k].task.id;
      break;
    }
  }
  if (!parentId) return { parentId: null, afterId: null };

  let afterId: ID | null = null;
  for (let k = i - 1; k >= 0; k--) {
    if (rows[k].depth === d) {
      afterId = rows[k].task.id;
      break;
    }
    if (rows[k].depth < d) break;
  }
  return { parentId, afterId };
}
