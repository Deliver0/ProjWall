/**
 * 弹出式流程图的数据契约、几何与本地布局持久化。
 *
 * 已有项目可复用 public/flow-storage.json 的定义，其余项目直接从任务生成。
 * 节点用 taskId 指回活动任务或来源项目的归档快照，归档节点只读。
 * 节点文字 = 任务文字，节点状态 = 任务 done/active；流程图可编辑，
 * 编辑后的节点/连线/位置存 localStorage（FLOW_LAYOUT_KEY），不写进 BoardSnapshot。
 */

import type { ArchivedItem, Project, Task } from './types';

export const FLOW_PROJECT_ID = 'prj_srv_flow';
export const FLOW_DATA_URL = 'flow-storage.json';
export const FLOW_LAYOUT_KEY = 'projwall.flow.storage.v1';

export const GRID = 8;
export const NODE_W = 176;
export const NODE_H = 60;

export interface FlowNode {
  key: string;
  taskId: string;
  /** 与项目任务 text 逐字一致 */
  text: string;
  sub: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** 仅保留 'blocked' 以兼容旧 localStorage 布局；三色口径下不参与配色，读入即归一为 main。 */
  kind: 'main' | 'blocked';
  done: boolean;
  active: boolean;
  /** 从归档快照派生，禁止回写成活动任务。恢复后自动清除此标记。 */
  archived?: boolean;
  /** 仅影响流程图视图，保留关联任务、节点位置和连线。 */
  hidden?: boolean;
  /** 布局内的隐藏顺序，用于逆序撤销。旧布局可能只有 hidden。 */
  hiddenOrder?: number;
}

export interface FlowEdge {
  id?: string;
  from: string;
  to: string;
  label: string;
}

export interface FlowLink {
  label: string;
  href: string;
}

export interface FlowDef {
  version: number;
  projectId: string;
  generatedAt: string;
  title: string;
  subtitle: string;
  width: number;
  height: number;
  nodeWidth: number;
  nodeHeight: number;
  colors: { done: string; active: string; todo: string };
  nodes: FlowNode[];
  edges: FlowEdge[];
  notes: string[];
  links: FlowLink[];
}

/** 可编辑布局：节点位置、连线、平移缩放。text/done/active 每次打开时与项目任务对齐。 */
export interface FlowLayout {
  version: 1;
  nodes: FlowNode[];
  edges: FlowEdge[];
  pan: { x: number; y: number };
  zoom: number;
  updatedAt: number;
}

/**
 * 三种状态，严格对齐主界面任务行：
 *   done   蓝 · 已完成   = 任务打钩
 *   active 黄 · 推进中   = 任务未打钩且插了「推进中」小旗子
 *   todo   灰 · 待完成   = 任务未打钩、未插旗
 * 不用红绿，色盲安全；没有第四种状态。
 */
export type FlowStatus = 'done' | 'active' | 'todo';
export const STATUS_ORDER: FlowStatus[] = ['todo', 'active', 'done'];
export const STATUS_META: Record<FlowStatus, { badge: string; color: string; label: string }> = {
  done: { badge: '✓', color: 'var(--primary)', label: '已完成' },
  active: { badge: '▶', color: 'var(--accent)', label: '推进中' },
  todo: { badge: '·', color: 'var(--text-muted)', label: '待完成' },
};

let defsCache: Promise<Record<string, FlowDef>> | null = null;

/** 兼容两种载体：单份 spec（带 projectId）或 { flows: {id: spec} }。失败不缓存，下次打开会重试。 */
export function loadFlowDefs(): Promise<Record<string, FlowDef>> {
  if (!defsCache) {
    defsCache = fetch(new URL(FLOW_DATA_URL, document.baseURI).href, { cache: 'no-cache' })
      .then((r) => {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then((d: any) => {
        if (d && typeof d.projectId === 'string' && Array.isArray(d.nodes)) {
          return { [d.projectId]: d as FlowDef } as Record<string, FlowDef>;
        }
        return (d?.flows ?? {}) as Record<string, FlowDef>;
      })
      .catch((e) => {
        defsCache = null;
        console.warn('[ProjWall] 流程图数据加载失败', e);
        return {} as Record<string, FlowDef>;
      });
  }
  return defsCache;
}

export function edgeKey(e: FlowEdge, i: number): string {
  return e.id || `${e.from}->${e.to}#${i}`;
}

export function edgeId(): string {
  return 'e_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
}

export function newTaskId(): string {
  return 'flow_n_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
}

/** 新节点编号：已有 N1/N2 时接着往后排，不跟 S0/S8 撞。 */
export function nextNodeKey(nodes: FlowNode[]): string {
  let n = 0;
  for (const x of nodes) {
    const m = /^N(\d+)$/.exec(x.key);
    if (m) n = Math.max(n, Number(m[1]));
  }
  return 'N' + (n + 1);
}

/** 历史布局里可能有 kind='blocked'，三色口径下统一归为 main（状态只看 done/active）。 */
function normalizeNode(n: FlowNode): FlowNode {
  return { ...n, w: n.w || NODE_W, h: n.h || NODE_H, kind: n.kind === 'blocked' ? 'main' : n.kind };
}

export function layoutFromDef(def: FlowDef): FlowLayout {
  return {
    version: 1,
    nodes: def.nodes.map(normalizeNode),
    edges: def.edges.map((e, i) => ({ ...e, id: e.id || `e_${i + 1}` })),
    pan: { x: 0, y: 0 },
    zoom: 1,
    updatedAt: Date.now(),
  };
}

/** 按稳定项目 id 取历史，包含归档子树；活动任务优先，避免恢复后重复。 */
export function archivedFlowTasks(project: Project, archives: ArchivedItem[]): Task[] {
  const tasks = new Map<string, Task>();
  for (const item of [...archives].sort((a, b) => a.archivedAt - b.archivedAt)) {
    if (item.sourceProjectId !== project.id) continue;
    const p = item.payload;
    const history = p.kind === 'task' ? [p.task, ...p.subtree] : p.tasks;
    for (const task of history) tasks.set(task.id, task);
  }
  for (const task of project.tasks) tasks.delete(task.id);
  return [...tasks.values()];
}

/** 没有外部定义的项目也能直接打开，任务与层级连线在 reconcile 中生成。 */
export function flowDefForProject(project: Project): FlowDef {
  return {
    version: 1, projectId: project.id, title: project.title, subtitle: '', generatedAt: '',
    width: 960, height: 640, nodeWidth: NODE_W, nodeHeight: NODE_H,
    colors: { done: 'var(--primary)', active: 'var(--accent)', todo: 'var(--text-muted)' },
    nodes: [], edges: [], notes: [], links: [],
  };
}

/** 保留已有布局与连线，补入活动/归档任务；只为新增节点补父子连线。 */
export function reconcileFlowLayout(l: FlowLayout, tasks: Task[], history: Task[]): FlowLayout {
  const archived = new Map(history.map((t) => [t.id, t]));
  const byId = new Map([...history, ...tasks].map((t) => [t.id, t]));
  const nodes = l.nodes.map((n) => {
    const t = byId.get(n.taskId);
    return { ...n, ...(t ? { text: t.text, done: t.done, active: t.active } : {}), archived: archived.has(n.taskId) };
  });
  const known = new Set(nodes.map((n) => n.taskId));
  const added = new Set<string>();
  const b = nodes.length ? nodeBounds(nodes) : { minX: 40, maxY: -60 };
  let i = 0;
  for (const t of [...tasks, ...history]) {
    if (known.has(t.id)) continue;
    nodes.push({
      key: nextNodeKey(nodes), taskId: t.id, text: t.text, sub: '',
      x: b.minX + (i % 4) * 240, y: b.maxY + 100 + Math.floor(i / 4) * 100,
      w: NODE_W, h: NODE_H, kind: 'main', done: t.done, active: t.active, archived: archived.has(t.id),
    });
    known.add(t.id); added.add(t.id); i++;
  }
  const edges = [...l.edges];
  const byTask = new Map(nodes.map((n) => [n.taskId, n]));
  for (const t of byId.values()) {
    const from = t.parentId ? byTask.get(t.parentId) : undefined;
    const to = byTask.get(t.id);
    if (from && to && (added.has(t.id) || added.has(t.parentId!)) &&
        !edges.some((e) => e.from === from.key && e.to === to.key)) {
      edges.push({ id: edgeId(), from: from.key, to: to.key, label: '' });
    }
  }
  return { ...l, nodes, edges };
}

export function loadFlowLayout(projectId: string | null): FlowLayout | null {
  if (!projectId) return null;
  try {
    const raw = localStorage.getItem(layoutKey(projectId));
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (d?.version !== 1 || !Array.isArray(d.nodes) || !Array.isArray(d.edges)) return null;
    return {
      version: 1,
      nodes: d.nodes.map((n: FlowNode) => normalizeNode(n)),
      edges: d.edges.map((e: FlowEdge, i: number) => ({ ...e, id: e.id || `e_${i + 1}` })),
      pan: d.pan && Number.isFinite(d.pan.x) ? d.pan : { x: 0, y: 0 },
      zoom: Number.isFinite(d.zoom) ? d.zoom : 1,
      updatedAt: d.updatedAt ?? Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveFlowLayout(l: FlowLayout, projectId: string | null) {
  if (!projectId) return;
  try {
    localStorage.setItem(layoutKey(projectId), JSON.stringify({ ...l, updatedAt: Date.now() }));
  } catch (e) {
    console.warn('[ProjWall] 流程图布局保存失败', e);
  }
}

export function clearFlowLayout(projectId: string | null) {
  if (!projectId) return;
  try {
    localStorage.removeItem(layoutKey(projectId));
  } catch {
    /* ignore */
  }
}

/** 布局按项目隔离，避免切换项目时旧布局串扰。 */
function layoutKey(projectId: string): string {
  return FLOW_LAYOUT_KEY + '.' + projectId;
}

export function statusOf(
  node: FlowNode,
  task?: { done: boolean; active: boolean }
): { status: FlowStatus; badge: string; color: string; label: string } {
  const done = task ? task.done : node.done;
  const active = task ? task.active : node.active;
  // 只由 done / active 决定，完全跟随主界面任务行；kind 不参与配色。
  const status: FlowStatus = done ? 'done' : active ? 'active' : 'todo';
  return { status, ...STATUS_META[status] };
}

/** 把目标状态换算成节点 + 任务字段；kind 恒为 main，历史布局里的 blocked 会被归一化。 */
export function fieldsForStatus(status: FlowStatus): Pick<FlowNode, 'done' | 'active' | 'kind'> {
  switch (status) {
    case 'done': return { done: true, active: false, kind: 'main' };
    case 'active': return { done: false, active: true, kind: 'main' };
    default: return { done: false, active: false, kind: 'main' };
  }
}

/** 连线几何：上下对齐走竖直线，普通情况走中点直角折线，回环绕下方。 */
export function edgePath(
  from: FlowNode,
  to: FlowNode
): { d: string; lx: number; ly: number } {
  const sx = from.x + from.w;
  const sy = from.y + from.h / 2;
  const ex = to.x - 8;
  const ey = to.y + to.h / 2;
  const cx1 = from.x + from.w / 2;
  const cx2 = to.x + to.w / 2;

  // 1) 同一竖列：直接从源底/顶连到目标顶/底，最短也不穿过任何节点。
  if (Math.abs(cx1 - cx2) < 12) {
    if (to.y > from.y) {
      return { d: `M ${cx1} ${from.y + from.h} L ${cx2} ${to.y}`, lx: cx1 + 8, ly: (from.y + from.h + to.y) / 2 };
    }
    return { d: `M ${cx1} ${from.y} L ${cx2} ${to.y + to.h}`, lx: cx1 + 8, ly: (from.y + to.y + to.h) / 2 };
  }

  // 2) 目标在源左侧（回环/反向）：绕下方走，避免折线穿过源节点。
  if (to.x + to.w < from.x + 12) {
    const my = Math.max(from.y + from.h, to.y + to.h) + 30;
    return {
      d: `M ${cx1} ${from.y + from.h} L ${cx1} ${my} L ${cx2} ${my} L ${cx2} ${to.y + to.h}`,
      lx: (cx1 + cx2) / 2,
      ly: my - 6,
    };
  }

  if (Math.abs(ey - sy) < 6) {
    return { d: `M ${sx} ${sy} L ${ex} ${ey}`, lx: (sx + ex) / 2, ly: sy - 8 };
  }
  const mx = (sx + ex) / 2;
  return {
    d: `M ${sx} ${sy} L ${mx} ${sy} L ${mx} ${ey} L ${ex} ${ey}`,
    lx: mx + 6,
    ly: (sy + ey) / 2 - 6,
  };
}

/** 命中测试：反序遍历，后画的节点在上层。 */
export function pointInNode(nodes: FlowNode[], x: number, y: number): FlowNode | null {
  for (let i = nodes.length - 1; i >= 0; i--) {
    const n = nodes[i];
    if (x >= n.x && x <= n.x + n.w && y >= n.y && y <= n.y + n.h) return n;
  }
  return null;
}

export function nodeBounds(nodes: FlowNode[]) {
  if (!nodes.length) return { minX: 0, minY: 0, maxX: 800, maxY: 400 };
  return {
    minX: Math.min(...nodes.map((n) => n.x)),
    minY: Math.min(...nodes.map((n) => n.y)),
    maxX: Math.max(...nodes.map((n) => n.x + n.w)),
    maxY: Math.max(...nodes.map((n) => n.y + n.h)),
  };
}
