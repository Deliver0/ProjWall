import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as RPointerEvent } from 'react';
import { Download, Link2, Maximize2, Minus, Plus, RotateCcw, SquarePlus, Trash2, X } from 'lucide-react';
import {
  GRID, NODE_H, NODE_W, STATUS_META, STATUS_ORDER, clearFlowLayout, edgeId, edgeKey,
  edgePath, fieldsForStatus, layoutFromDef, loadFlowDefs, loadFlowLayout, newTaskId,
  nextNodeKey, nodeBounds, pointInNode, saveFlowLayout, statusOf,
  archivedFlowTasks, flowDefForProject, reconcileFlowLayout,
} from '../domain/flow';
import type { FlowDef, FlowLayout, FlowNode, FlowStatus } from '../domain/flow';
import { useBoard } from '../store/useBoardStore';
import { FlowNodeContent } from './FlowNodeContent';

type Selected = { kind: 'node' | 'edge'; id: string } | { kind: 'group'; ids: Set<string> } | null;
type Box = { x: number; y: number; width: number; height: number };

function selectNodes(keys: string[]): Selected {
  if (!keys.length) return null;
  return keys.length === 1 ? { kind: 'node', id: keys[0] } : { kind: 'group', ids: new Set(keys) };
}

function includesNode(selection: Selected, key: string) {
  return selection?.kind === 'group' ? selection.ids.has(key) : selection?.kind === 'node' && selection.id === key;
}
type Editing = { kind: 'node'; id: string } | null;
type Drag =
  | { kind: 'box'; sx: number; sy: number; previous: Selected }
  | { kind: 'node'; sx: number; sy: number; ox: number; oy: number; origins: Map<string, FlowNode> }
  | { kind: 'pan'; sx: number; sy: number; px: number; py: number }
  | { kind: 'link'; from: string };

/**
 * 全屏流程图编辑器。
 *
 * 界面只有两行：一条极简工具栏 + 一块画布，没有清单、图例、判据等文字块。
 * 拖动节点 / 拖空白处平移 / 滚轮缩放 / 端口拖拽或连线模式加箭头 /
 * 双击节点改文字 / 点右上角圆点切状态 / Delete 从图中移除 / N 新增 / L 连线 /
 * Ctrl+Z 撤销隐藏 / 导出 JSON / 重置。节点与项目任务保持一一对应。
 */
export function FlowPanel() {
  const flowProjectId = useBoard((s) => s.ui.flowProjectId);
  const project = useBoard((s) => s.projects.find((p) => p.id === s.ui.flowProjectId) ?? null);
  const archives = useBoard((s) => s.archives);
  const openFlow = useBoard((s) => s.openFlow);
  const syncFlowTasks = useBoard((s) => s.syncFlowTasks);

  const [def, setDef] = useState<FlowDef | null>(null);
  const [layout, setLayout] = useState<FlowLayout | null>(null);
  const [selected, setSelected] = useState<Selected>(null);
  const [marquee, setMarquee] = useState<Box | null>(null);
  const [editing, setEditing] = useState<Editing>(null);
  const [draft, setDraft] = useState('');
  const [linkMode, setLinkMode] = useState(false);
  const [linkFrom, setLinkFrom] = useState<string | null>(null);
  const [tempLink, setTempLink] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);

  const canvasRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const editRef = useRef<HTMLTextAreaElement>(null);
  const pendingHeights = useRef(new Map<string, number>());
  const heightFrame = useRef<number | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const layoutRef = useRef<FlowLayout | null>(null);
  const layoutProjectRef = useRef<string | null>(null);
  layoutRef.current = layout;
  const flowProjectIdRef = useRef(flowProjectId);
  flowProjectIdRef.current = flowProjectId;

  // foreignObject 里的 autoFocus 在部分 Chromium 版本不触发，补一次显式聚焦。
  useEffect(() => {
    if (editing) requestAnimationFrame(() => editRef.current?.focus());
  }, [editing]);

  const applyLayout = useCallback((next: FlowLayout, sync = true) => {
    if (!flowProjectId || layoutProjectRef.current !== flowProjectId) return;
    setLayout(next);
    layoutRef.current = next;
    saveFlowLayout(next, flowProjectId);
    if (!sync || !flowProjectId) return;
    const p = useBoard.getState().projects.find((x) => x.id === flowProjectId);
    if (!p) return;
    const historyIds = new Set(archivedFlowTasks(p, useBoard.getState().archives).map((t) => t.id));
    // 归档快照只展示；现有任务的完成状态也必须双向同步。
    const specs = next.nodes.filter((n) => !historyIds.has(n.taskId) &&
      (p.tasks.some((t) => t.id === n.taskId) || !n.done)).map((n) => ({
      id: n.taskId, text: n.text, done: n.done, active: n.active,
    }));
    const same = p.tasks.length === specs.length && specs.every((s, i) => {
      const t = p.tasks[i];
      return t.id === s.id && t.text === s.text && t.done === s.done && t.active === s.active;
    });
    if (!same) syncFlowTasks(flowProjectId, specs);
  }, [flowProjectId, syncFlowTasks]);

  const fitLayout = useCallback((base?: FlowLayout) => {
    const cur = base ?? layoutRef.current;
    const el = svgRef.current;
    if (!cur || !el) return;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const b = nodeBounds(cur.nodes.filter((n) => !n.hidden));
    const w = Math.max(1, b.maxX - b.minX + 80);
    const h = Math.max(1, b.maxY - b.minY + 80);
    const z = Math.max(0.35, Math.min(1.35, (r.width - 24) / w, (r.height - 24) / h));
    const next: FlowLayout = {
      ...cur, zoom: z,
      pan: {
        x: (r.width - (b.maxX - b.minX) * z) / 2 - b.minX * z,
        y: (r.height - (b.maxY - b.minY) * z) / 2 - b.minY * z,
      },
    };
    setLayout(next);
    layoutRef.current = next;
    saveFlowLayout(next, flowProjectIdRef.current);
  }, []);

  const measureNode = useCallback((key: string, height: number) => {
    pendingHeights.current.set(key, Math.max(NODE_H, height));
    if (heightFrame.current !== null) return;
    heightFrame.current = requestAnimationFrame(() => {
      heightFrame.current = null;
      const cur = layoutRef.current;
      const heights = new Map(pendingHeights.current);
      pendingHeights.current.clear();
      if (!cur || layoutProjectRef.current !== flowProjectIdRef.current) return;
      let changed = false;
      const nodes = cur.nodes.map((n) => {
        const h = heights.get(n.key) ?? n.h;
        if (h !== n.h) changed = true;
        return h === n.h ? n : { ...n, h };
      });
      if (!changed) return;
      // 增高时仅推开原本在下方、同一横向范围内的节点，保留手工布局的列。
      const sorted = nodes.map((n, i) => ({ ...n, old: cur.nodes[i] })).sort((a, b) => a.old.y - b.old.y);
      for (let i = 0; i < sorted.length; i++) {
        const n = sorted[i];
        for (const above of sorted.slice(0, i)) {
          if (above.x < n.x + n.w + 16 && above.x + above.w + 16 > n.x &&
              above.old.y + above.old.h <= n.old.y &&
              (above.h > above.old.h || above.y > above.old.y)) {
            n.y = Math.max(n.y, above.y + above.h + 24);
          }
        }
      }
      const byKey = new Map(sorted.map(({ old: _old, ...n }) => [n.key, n]));
      const next = { ...cur, nodes: nodes.map((n) => byKey.get(n.key)!) };
      setLayout(next); layoutRef.current = next;
      saveFlowLayout(next, flowProjectIdRef.current);
    });
  }, []);

  useEffect(() => () => {
    if (heightFrame.current !== null) cancelAnimationFrame(heightFrame.current);
    heightFrame.current = null;
    pendingHeights.current.clear();
  }, [flowProjectId]);

  // 只在打开浮层时初始化一次；project 变化不重跑，否则编辑过程中会被重置。
  useEffect(() => {
    dragRef.current = null; setMarquee(null);
    layoutProjectRef.current = null;
    layoutRef.current = null;
    if (!flowProjectId) return;
    let alive = true;
    setDef(null); setLayout(null); setSelected(null);
    setEditing(null); setLinkMode(false); setLinkFrom(null); setTempLink(null);
    void loadFlowDefs().then((flows) => {
      if (!alive) return;
      const state = useBoard.getState();
      const p = state.projects.find((x) => x.id === flowProjectId);
      if (!p) return;
      const d = flows[flowProjectId] ?? flowDefForProject(p);
      const stored = loadFlowLayout(flowProjectId);
      // def 里新增了节点（如阶段计划 E 行）时以 def 为准，避免旧布局吞掉新节点
      const base = stored && stored.nodes.length && stored.nodes.length >= d.nodes.length
        ? stored
        : layoutFromDef(d);
      const l = reconcileFlowLayout(base, p.tasks, archivedFlowTasks(p, state.archives));
      setDef(d);
      layoutProjectRef.current = flowProjectId;
      // 打开、刷新与重置只构建视图，不复活旧布局里的归档任务。
      applyLayout(l, false);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (alive && layoutProjectRef.current === flowProjectId) fitLayout();
        });
      });
    });
    return () => { alive = false; };
  }, [flowProjectId, applyLayout, fitLayout]);

  const ready = !!layout;
  useEffect(() => {
    const base = layoutRef.current;
    if (!project || !ready || !base || layoutProjectRef.current !== project.id) return;
    const next = reconcileFlowLayout(base, project.tasks, archivedFlowTasks(project, archives));
    if (JSON.stringify(next) !== JSON.stringify(base)) applyLayout(next, false);
  }, [project, archives, ready, applyLayout]);

  const toCanvas = (e: { clientX: number; clientY: number }) => {
    const el = svgRef.current!;
    const r = el.getBoundingClientRect();
    const l = layoutRef.current!;
    return {
      x: (e.clientX - r.left - l.pan.x) / l.zoom,
      y: (e.clientY - r.top - l.pan.y) / l.zoom,
    };
  };

  const addEdge = (from: string, to: string) => {
    const l = layoutRef.current;
    if (!l || from === to) return;
    if (l.edges.some((e) => e.from === from && e.to === to)) return;
    const id = edgeId();
    applyLayout({ ...l, edges: [...l.edges, { id, from, to, label: '' }] }, false);
    setLinkFrom(null);
    setLinkMode(false);
    setSelected({ kind: 'edge', id });
  };

  const handleLinkClick = (key: string) => {
    if (!linkFrom) {
      setLinkFrom(key);
      setSelected({ kind: 'node', id: key });
    } else if (linkFrom !== key) {
      addEdge(linkFrom, key);
    } else {
      setLinkFrom(null);
    }
  };

  // Capture before nodes, ports and status dots can start their own actions.
  const beginBox = (e: RPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 || !(e.ctrlKey || e.metaKey) || dragRef.current ||
        (e.target as Element).closest('textarea, input')) return;
    e.stopPropagation();
    e.preventDefault();
    editRef.current?.blur();
    const p = toCanvas(e);
    dragRef.current = { kind: 'box', sx: p.x, sy: p.y, previous: selected };
    setLinkMode(false); setLinkFrom(null);
    setMarquee({ ...p, width: 0, height: 0 });
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const updateBox = (d: Extract<Drag, { kind: 'box' }>, p: { x: number; y: number }, l: FlowLayout) => {
    const x = Math.min(d.sx, p.x), y = Math.min(d.sy, p.y);
    const right = Math.max(d.sx, p.x), bottom = Math.max(d.sy, p.y);
    setMarquee({ x, y, width: right - x, height: bottom - y });
    setSelected(selectNodes(l.nodes.filter(n => !n.hidden && n.x <= right && n.x + n.w >= x &&
      n.y <= bottom && n.y + n.h >= y).map(n => n.key)));
  };

  const beginPan = (e: RPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 && e.button !== 1) return;
    const l = layoutRef.current;
    if (!l || dragRef.current) return;
    if (e.button === 0) setSelected(null);
    dragRef.current = { kind: 'pan', sx: e.clientX, sy: e.clientY, px: l.pan.x, py: l.pan.y };
    try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  };

  const beginNode = (e: RPointerEvent<SVGGElement>, n: FlowNode) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    if (linkMode) { handleLinkClick(n.key); return; }
    const group = selected?.kind === 'group' && selected.ids.has(n.key);
    if (!group) setSelected({ kind: 'node', id: n.key });
    const moving = group ? layoutRef.current!.nodes.filter(item => !item.hidden && selected.ids.has(item.key)) : [n];
    const p = toCanvas(e);
    dragRef.current = { kind: 'node', sx: p.x, sy: p.y, ox: n.x, oy: n.y,
      origins: new Map(moving.map(item => [item.key, item])) };
    try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  };

  const beginLink = (e: RPointerEvent<SVGCircleElement>, n: FlowNode) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    const p = toCanvas(e);
    dragRef.current = { kind: 'link', from: n.key };
    setTempLink({ x1: n.x + n.w, y1: n.y + n.h / 2, x2: p.x, y2: p.y });
    try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  };

  const onMove = (e: RPointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    const l = layoutRef.current;
    if (!d || !l) return;
    if (d.kind === 'box') {
      updateBox(d, toCanvas(e), l);
    } else if (d.kind === 'pan') {
      const next = { ...l, pan: { x: d.px + (e.clientX - d.sx), y: d.py + (e.clientY - d.sy) } };
      setLayout(next); layoutRef.current = next;
    } else if (d.kind === 'node') {
      const p = toCanvas(e);
      const dx = p.x - d.sx, dy = p.y - d.sy;
      // Snap only the anchor so the spacing of the group stays intact.
      const step = e.altKey ? 1 : GRID;
      const nx = Math.round((d.ox + dx) / step) * step;
      const ny = Math.round((d.oy + dy) / step) * step;
      const next = { ...l, nodes: l.nodes.map((n) => {
        const origin = d.origins.get(n.key);
        return origin ? { ...n, x: origin.x + (nx - d.ox), y: origin.y + (ny - d.oy) } : n;
      }) };
      setLayout(next); layoutRef.current = next;
    } else {
      const p = toCanvas(e);
      setTempLink((prev) => prev ? { ...prev, x2: p.x, y2: p.y } : prev);
    }
  };

  const onUp = (e: RPointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    const l = layoutRef.current;
    dragRef.current = null;
    if (!d || !l) return;
    if (d.kind === 'box') {
      updateBox(d, toCanvas(e), l);
      setMarquee(null);
    } else if (d.kind === 'link') {
      const p = toCanvas(e);
      const target = pointInNode(l.nodes.filter((n) => !n.hidden), p.x, p.y);
      if (target && target.key !== d.from) addEdge(d.from, target.key);
      setTempLink(null);
    } else {
      saveFlowLayout(l, flowProjectId);
    }
    try { svgRef.current?.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
  };

  const cancelDrag = useCallback(() => {
    const d = dragRef.current;
    dragRef.current = null;
    if (d?.kind === 'box') {
      setSelected(d.previous);
      setMarquee(null);
    } else if (d?.kind === 'node' && layoutRef.current) {
      const l = layoutRef.current;
      const next = { ...l, nodes: l.nodes.map(n => {
        const origin = d.origins.get(n.key);
        return origin ? { ...n, x: origin.x, y: origin.y } : n;
      }) };
      setLayout(next); layoutRef.current = next;
    } else if (d?.kind === 'link') setTempLink(null);
  }, []);

  const addNode = () => {
    const l = layoutRef.current;
    if (!l) return;
    // 新节点放在「最下一行再往下 48px」的空白行，绝不压在已有节点上。
    const b = nodeBounds(l.nodes);
    const y = Math.round((b.maxY + 48) / GRID) * GRID;
    let x = Math.round(b.minX / GRID) * GRID;
    for (let i = 0; i < 14; i++) {
      const cx = Math.round((b.minX + i * (NODE_W + 40)) / GRID) * GRID;
      const clash = l.nodes.some((n) =>
        Math.abs(n.y - y) < NODE_H + 16 && cx < n.x + n.w + 16 && cx + NODE_W + 16 > n.x);
      x = cx;
      if (!clash) break;
    }
    const key = nextNodeKey(l.nodes);
    const node: FlowNode = {
      key, taskId: newTaskId(), text: '新节点', sub: '',
      x, y, w: NODE_W, h: NODE_H, kind: 'main', done: false, active: false,
    };
    applyLayout({ ...l, nodes: [...l.nodes, node] });
    setSelected({ kind: 'node', id: key });
    setEditing({ kind: 'node', id: key });
    setDraft('新节点');
    requestAnimationFrame(() => fitLayout());
  };

  const hideNodes = (selection: Selected) => {
    const l = layoutRef.current;
    if (!l) return;
    const hiddenOrder = l.nodes.reduce((max, n) => Math.max(max, n.hiddenOrder ?? 0), 0) + 1;
    applyLayout({
      ...l,
      nodes: l.nodes.map((n) => includesNode(selection, n.key) ? { ...n, hidden: true, hiddenOrder } : n),
    }, false);
    setSelected(null);
    setEditing(null);
    if (linkFrom && includesNode(selection, linkFrom)) setLinkFrom(null);
  };

  const restoreLastHiddenNode = (): boolean => {
    const l = layoutRef.current;
    if (!l || layoutProjectRef.current !== flowProjectId) return false;
    let latest: FlowNode | undefined;
    for (const node of l.nodes) {
      if (node.hidden && (!latest || (node.hiddenOrder ?? 0) >= (latest.hiddenOrder ?? 0))) {
        latest = node;
      }
    }
    if (!latest) return false;
    // One hide operation shares one order. Legacy nodes without an order restore singly.
    const order = latest.hiddenOrder;
    const restored = l.nodes.filter(n => n.hidden && (order == null ? n === latest : n.hiddenOrder === order));
    const keys = new Set(restored.map(n => n.key));
    applyLayout({
      ...l,
      nodes: l.nodes.map((n) => keys.has(n.key) ? { ...n, hidden: undefined, hiddenOrder: undefined } : n),
    }, false);
    setSelected(selectNodes([...keys]));
    return true;
  };

  const removeEdge = (id: string) => {
    const l = layoutRef.current;
    if (!l) return;
    applyLayout({ ...l, edges: l.edges.filter((e, i) => edgeKey(e, i) !== id) }, false);
    setSelected(null);
  };

  const removeSelected = () => {
    if (!selected) return;
    if (selected.kind === 'edge') removeEdge(selected.id);
    else hideNodes(selected);
  };

  const setNodeStatus = (key: string, status: FlowStatus) => {
    const l = layoutRef.current;
    if (!l) return;
    if (l.nodes.find((n) => n.key === key)?.archived) return;
    const f = fieldsForStatus(status);
    applyLayout({ ...l, nodes: l.nodes.map((n) => n.key === key ? { ...n, ...f } : n) });
  };

  const cycleStatus = (key: string, cur: FlowStatus) => {
    const next = STATUS_ORDER[(STATUS_ORDER.indexOf(cur) + 1) % STATUS_ORDER.length];
    setSelected({ kind: 'node', id: key });
    setNodeStatus(key, next);
  };

  const setEdgeLabel = (id: string, label: string) => {
    const l = layoutRef.current;
    if (!l) return;
    applyLayout({
      ...l,
      edges: l.edges.map((e, i) => edgeKey(e, i) === id ? { ...e, label } : e),
    }, false);
  };

  const commitEdit = () => {
    if (!editing) return;
    const l = layoutRef.current;
    if (!l) { setEditing(null); return; }
    const v = draft.trim();
    applyLayout({
      ...l,
      nodes: l.nodes.map((n) => n.key === editing.id ? { ...n, text: v || n.text } : n),
    });
    setEditing(null);
  };

  const zoomBy = (delta: number) => {
    const l = layoutRef.current;
    if (!l) return;
    const el = svgRef.current;
    const r = el?.getBoundingClientRect();
    const mx = r ? r.width / 2 : 0, my = r ? r.height / 2 : 0;
    const z = Math.max(0.35, Math.min(2.2, +(l.zoom + delta).toFixed(2)));
    const k = z / l.zoom;
    const next = { ...l, zoom: z, pan: { x: mx - (mx - l.pan.x) * k, y: my - (my - l.pan.y) * k } };
    setLayout(next); layoutRef.current = next; saveFlowLayout(next, flowProjectId);
  };

  const exportJson = () => {
    const l = layoutRef.current;
    if (!l || !def) return;
    const nodes = l.nodes.filter((n) => !n.hidden);
    const keys = new Set(nodes.map((n) => n.key));
    const b = nodeBounds(nodes);
    const payload = {
      ...def,
      width: Math.max(def.width, Math.round(b.maxX + 80)),
      height: Math.max(def.height, Math.round(b.maxY + 80)),
      nodes,
      edges: l.edges.filter((e) => keys.has(e.from) && keys.has(e.to)),
      generatedAt: new Date().toISOString().slice(0, 10),
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'flow-storage.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const reset = () => {
    if (!def || !project) return;
    clearFlowLayout(flowProjectId);
    const l = reconcileFlowLayout(layoutFromDef(def), project.tasks, archivedFlowTasks(project, archives));
    applyLayout(l, false);
    setSelected(null); setEditing(null); setLinkMode(false); setLinkFrom(null); setTempLink(null);
    requestAnimationFrame(() => fitLayout(l));
  };

  const canvasProjectId = project?.id;
  // 外层画布在载入期间也已挂载，避免重新打开时在 SVG 出现前漏绑。
  useEffect(() => {
    const el = canvasRef.current;
    if (!el || !canvasProjectId) return;
    const onWheel = (e: WheelEvent) => {
      const l = layoutRef.current;
      if (!l || layoutProjectRef.current !== canvasProjectId || e.deltaY === 0) return;
      e.preventDefault();
      if (dragRef.current) return;
      const r = el.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      const z = Math.max(0.35, Math.min(2.2, l.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1)));
      const k = z / l.zoom;
      const next = { ...l, zoom: z, pan: { x: mx - (mx - l.pan.x) * k, y: my - (my - l.pan.y) * k } };
      setLayout(next); layoutRef.current = next; saveFlowLayout(next, canvasProjectId);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [canvasProjectId]);

  useEffect(() => {
    if (!flowProjectId) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const undoShortcut = (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z';
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) {
        if (e.key === 'Escape') { e.stopPropagation(); el.blur(); }
        if (undoShortcut) e.stopPropagation();
        return;
      }
      if (dragRef.current) {
        if (e.key === 'Escape') cancelDrag();
        if (undoShortcut || ['Escape', 'Delete', 'Backspace'].includes(e.key)) {
          e.preventDefault(); e.stopPropagation();
        }
        return;
      }
      if (undoShortcut && (e.repeat || restoreLastHiddenNode())) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selected) {
          e.preventDefault();
          e.stopPropagation();
          removeSelected();
        }
      } else if ((e.key === 'n' || e.key === 'N') && !e.ctrlKey && !e.metaKey) {
        e.preventDefault(); addNode();
      } else if ((e.key === 'l' || e.key === 'L') && !e.ctrlKey && !e.metaKey) {
        e.preventDefault(); setLinkMode((v) => !v); setLinkFrom(null);
      } else if (e.key === 'Escape') {
        if (selected?.kind === 'group') e.stopPropagation();
        setSelected(null); setLinkMode(false); setLinkFrom(null);
      }
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('blur', cancelDrag);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('blur', cancelDrag);
    };
  }, [flowProjectId, selected, linkFrom, cancelDrag]);

  const l = layoutProjectRef.current === flowProjectId ? layout : null;
  const nodes = useMemo(() => l?.nodes.filter((n) => !n.hidden) ?? [], [l?.nodes]);
  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.key, n])), [nodes]);
  const taskMap = useMemo(
    () => new Map((project ? [...archivedFlowTasks(project, archives), ...project.tasks] : []).map((t) => [t.id, t])),
    [project, archives]
  );
  const doneCount = nodes.filter((n) => statusOf(n, taskMap.get(n.taskId)).status === 'done').length;
  const selectedNode = selected?.kind === 'node' ? nodeMap.get(selected.id) : undefined;
  const selectedEdge = selected?.kind === 'edge'
    ? (l?.edges ?? []).find((e, i) => edgeKey(e, i) === selected.id)
    : undefined;

  if (!flowProjectId || !project) return null;

  return (
    <>
      <div className="flow-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) openFlow(null); }} />
      <div className="flow-panel" role="dialog" aria-modal="true" aria-label="流程图编辑器">
        <div className="flow-toolbar">
          <span className="flow-brand" title={project.title}>{project.title}</span>
          <span className="flow-kind">流程图</span>
          <span className="flow-sep" />
          <button type="button" className="flow-tool flow-add" title="新增节点 (N)" onClick={addNode}>
            <SquarePlus size={14} /> 新增节点
          </button>
          <button
            type="button"
            className={`flow-tool ${linkMode ? 'is-on' : ''}`}
            aria-pressed={linkMode}
            title="连线：点两个节点，或从节点右侧圆点拖到另一个节点 (L)"
            onClick={() => { setLinkMode((v) => !v); setLinkFrom(null); }}
          >
            <Link2 size={14} /> 连线
          </button>
          <button
            type="button"
            className="flow-tool"
            title={selected?.kind === 'edge' ? '移除箭头 (Delete)' : '从流程图隐藏节点 (Delete)，撤销 (Ctrl+Z)'}
            aria-label={selected?.kind === 'edge' ? '移除箭头' : '从流程图隐藏节点'}
            disabled={!selectedNode && !selectedEdge && selected?.kind !== 'group'}
            onClick={removeSelected}
          >
            <Trash2 size={14} />
          </button>

          {selected?.kind === 'group' && <span className="flow-count">已选 {selected.ids.size} 个节点</span>}
          {selectedNode && !selectedNode.archived && (
            <div className="flow-status-group" role="group" aria-label="节点状态">
              {STATUS_ORDER.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`flow-status-btn ${statusOf(selectedNode, taskMap.get(selectedNode.taskId)).status === s ? 'is-on' : ''}`}
                  aria-pressed={statusOf(selectedNode, taskMap.get(selectedNode.taskId)).status === s}
                  title={STATUS_META[s].label}
                  aria-label={STATUS_META[s].label}
                  onClick={() => setNodeStatus(selectedNode.key, s)}
                >{STATUS_META[s].label}</button>
              ))}
            </div>
          )}
          {selectedEdge && (
            <input
              className="flow-label-input"
              aria-label="箭头标签" placeholder="箭头标签"
              value={selectedEdge.label}
              onChange={(e) => selected?.kind === 'edge' && setEdgeLabel(selected.id, e.target.value)}
            />
          )}

          <div className="flow-view-tools">
            <button type="button" className="flow-tool" title="缩小" onClick={() => zoomBy(-0.12)}>
              <Minus size={14} />
            </button>
            <button type="button" className="flow-tool" title="适应画布" onClick={() => fitLayout()}>
              <Maximize2 size={13} /> {Math.round((l?.zoom ?? 1) * 100)}%
            </button>
            <button type="button" className="flow-tool" title="放大" onClick={() => zoomBy(0.12)}>
              <Plus size={14} />
            </button>
            <span className="flow-sep" />
            <button type="button" className="flow-tool" title="导出 flow-storage.json" onClick={exportJson}>
              <Download size={14} />
            </button>
            <button type="button" className="flow-tool" title="重置为初始流程图" onClick={reset}>
              <RotateCcw size={13} /> 重置
            </button>
            <span className="flow-count" title="已完成 / 节点总数">已完成 {doneCount}/{nodes.length}</span>
          </div>
          <button
            type="button"
            className="flow-tool flow-close"
            title="关闭 (Esc)"
            aria-label="关闭流程图"
            onClick={() => openFlow(null)}
          >
            <X size={17} />
          </button>
        </div>

        <div className="flow-canvas" ref={canvasRef}>
          {l ? (
            <svg
              ref={svgRef}
              className="flow-svg"
              onPointerDownCapture={(e) => {
                if (e.button !== 1) return beginBox(e);
                // 中键优先平移，避免触发节点、状态圆点、连线或浏览器自动滚动。
                e.preventDefault();
                e.stopPropagation();
                beginPan(e);
              }}
              onAuxClick={(e) => { if (e.button === 1) e.preventDefault(); }}
              onPointerDown={beginPan}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={cancelDrag}
              onLostPointerCapture={cancelDrag}
              onDoubleClick={(e) => {
                if (e.ctrlKey || e.metaKey) return;
                const p = toCanvas(e);
                const node = pointInNode(nodes, p.x, p.y);
                if (!node || node.archived) return;
                setSelected({ kind: 'node', id: node.key });
                setEditing({ kind: 'node', id: node.key });
                setDraft(node.text);
              }}
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <marker id="flow-arrow" markerWidth="9" markerHeight="9" refX="8" refY="3" orient="auto">
                  <path d="M0,0 L0,6 L8,3 z" className="flow-arrow-tip" />
                </marker>
                <marker markerUnits="userSpaceOnUse" viewBox="0 0 8 6" id="flow-arrow-focus" markerWidth="14" markerHeight="11" refX="8" refY="3" orient="auto">
                  <path d="M0,0 L0,6 L8,3 z" className="flow-arrow-tip is-focused" />
                </marker>
              </defs>
              <g transform={`translate(${l.pan.x} ${l.pan.y}) scale(${l.zoom})`}>
                {l.edges.map((e, i) => {
                  const a = nodeMap.get(e.from);
                  const b = nodeMap.get(e.to);
                  if (!a || !b) return null;
                  const { d, lx, ly } = edgePath(a, b);
                  const id = edgeKey(e, i);
                  const isSel = selected?.kind === 'edge' && selected.id === id;
                  const connected = includesNode(selected, e.from) || includesNode(selected, e.to);
                  return (
                    <g key={id} className={`flow-edge-group ${isSel ? 'is-selected' : ''} ${connected ? 'is-connected' : ''}`} data-edge-id={id}>
                      <path d={d} className="flow-edge" />
                      <path
                        d={d}
                        className="flow-edge-hit"
                        onPointerDown={(ev) => {
                          ev.stopPropagation();
                          setSelected({ kind: 'edge', id });
                        }}
                      />
                      {e.label && <text x={lx} y={ly} className="flow-edge-label">{e.label}</text>}
                    </g>
                  );
                })}

                {tempLink && (
                  <path
                    className="flow-temp-link"
                    d={`M ${tempLink.x1} ${tempLink.y1} L ${tempLink.x2} ${tempLink.y2}`}
                  />
                )}

                {nodes.map((n) => {
                  const t = taskMap.get(n.taskId);
                  const { status, color, label } = statusOf(n, t);
                  const isSel = includesNode(selected, n.key);
                  return (
                    <g
                      key={n.key}
                      className={`flow-node is-${status} ${isSel ? 'is-selected' : ''} ${linkFrom === n.key ? 'is-link-from' : ''}`}
                      data-node-key={n.key}
                      data-task-id={n.taskId}
                      data-archived={n.archived || undefined}
                      onPointerDown={(e) => beginNode(e, n)}
                    >
                      <title>{`${t ? t.text : n.text} · ${label}${n.archived ? ' · 已归档（历史记录）' : ' ｜ 拖动移动 · 双击改名 · 点右上圆点切状态'}`}</title>
                      {isSel && (
                        <rect className="flow-selection" x={n.x} y={n.y} width={n.w} height={n.h} rx="8" />
                      )}
                      <rect
                        className="flow-node-box" x={n.x} y={n.y}
                        width={n.w} height={n.h} rx="8"
                      />
                      <text className="flow-k" x={n.x + 14} y={n.y + 17}>{n.key}</text>
                      <foreignObject className="flow-node-body" x={n.x + 14} y={n.y + 24} width={n.w - 28} height={Math.max(20, n.h - 34)}>
                        <FlowNodeContent
                          nodeKey={n.key} text={editing?.id === n.key ? draft : (t ? t.text : n.text)}
                          subtitle={n.sub}
                          hidden={editing?.id === n.key} onHeight={measureNode}
                        />
                      </foreignObject>
                      <g className="flow-state-control"
                        onDoubleClick={e => e.stopPropagation()}
                        onPointerDown={e => {
                          e.stopPropagation();
                          if (e.button === 0 && !n.archived) cycleStatus(n.key, status);
                        }}
                      >
                        <title>{n.archived ? `已归档 · ${label}（只读）` : `切换状态（当前：${label}）`}</title>
                        <rect x={n.x + n.w - 66} y={n.y + 2} width={64} height={21} fill="transparent" />
                        <text className="flow-node-state" x={n.x + n.w - 25} y={n.y + 17} textAnchor="end">
                          {n.archived ? '已归档' : label}
                        </text>
                        <circle className="flow-status-dot" cx={n.x + n.w - 12} cy={n.y + 13} r={6} fill={color} />
                        {status === 'done' && !n.archived && (
                          <path className="flow-done-mark" d={`M${n.x + n.w - 14.5},${n.y + 13} l1.8,1.8 3.4,-3.6`} />
                        )}
                      </g>
                      <circle
                        className="flow-port" cx={n.x + n.w} cy={n.y + n.h / 2} r={6}
                        onPointerDown={(e) => beginLink(e, n)}
                      >
                        <title>拖到另一个节点即可连线</title>
                      </circle>
                      {editing?.kind === 'node' && editing.id === n.key && (
                        <foreignObject x={n.x + 12} y={n.y + 22} width={n.w - 24} height={Math.max(26, n.h - 30)}>
                          <textarea
                            ref={editRef}
                            className="flow-inline-input"
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                            onPointerDown={(e) => e.stopPropagation()}
                            onDoubleClick={(e) => e.stopPropagation()}
                            onBlur={commitEdit}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commitEdit(); }
                              if (e.key === 'Escape') { e.stopPropagation(); setEditing(null); }
                            }}
                          />
                        </foreignObject>
                      )}
                    </g>
                  );
                })}
                {marquee && <rect {...marquee} className="flow-marquee" pointerEvents="none" />}
              </g>
            </svg>
          ) : (
            <div className="flow-empty">
              正在加载流程图…
            </div>
          )}
        </div>
      </div>
    </>
  );
}
