import { useEffect, useRef, useState } from 'react';
import { MAX_ZOOM, MIN_ZOOM } from '../domain/constants';
import { useBoard } from '../store/useBoardStore';
import { groupMoveDelta } from '../domain/projectSelection';
import type { Project } from '../domain/types';
import { Card } from './Card';
import { CountdownCard } from './CountdownCard';

/** 命中卡片、卡片容器或缩放手柄 —— 这些都不该触发画布平移 */
function hitsCard(el: HTMLElement | null) {
  return !!el?.closest('.card, .react-rnd, .react-resizable-handle, .rz');
}

export function Canvas() {
  const viewport = useBoard((s) => s.viewport);
  const setViewport = useBoard((s) => s.setViewport);
  const projects = useBoard((s) => s.projects);
  const createProject = useBoard((s) => s.createProject);
  const moveProjects = useBoard((s) => s.moveProjects);
  const focusMode = useBoard((s) => s.settings.focusMode);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [groupPreview, setGroupPreview] = useState<Map<string, { x: number; y: number }> | null>(null);
  const selectionRef = useRef<{
    sx: number; sy: number; previous: Set<string>;
    boxes: { id: string; left: number; right: number; top: number; bottom: number }[];
  } | null>(null);
  const groupRef = useRef<{ sx: number; sy: number; zoom: number; projects: Project[]; delta: { x: number; y: number } } | null>(null);
  const suppressDoubleClick = useRef(0);

  const ref = useRef<HTMLDivElement>(null);
  const [panning, setPanning] = useState(false);
  const panRef = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);

  const cancelGesture = () => {
    if (selectionRef.current) setSelected(selectionRef.current.previous);
    selectionRef.current = null;
    groupRef.current = null;
    panRef.current = null;
    setMarquee(null); setGroupPreview(null); setPanning(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { cancelGesture(); setSelected(new Set()); }
      else if ((e.ctrlKey || e.metaKey) && ['z', 'y', '0', 'f'].includes(e.key.toLowerCase())) cancelGesture();
    };
    const onBlur = () => cancelGesture();
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('blur', onBlur);
    return () => { window.removeEventListener('keydown', onKey, true); window.removeEventListener('blur', onBlur); };
  }, []);

  useEffect(() => {
    const ids = new Set(projects.map(p => p.id));
    setSelected(prev => [...prev].every(id => ids.has(id)) ? prev : new Set([...prev].filter(id => ids.has(id))));
  }, [projects]);

  useEffect(() => {
    if (focusMode) { cancelGesture(); setSelected(new Set()); }
  }, [focusMode]);

  // 滚轮 = 以鼠标为锚点缩放，和流程图编辑器一致（deltaY<0 放大 1.1）。
  // 不再需要 Ctrl/Meta，也不再用滚轮平移；平移改由「拖画布空白处」完成。
  // 卡片内容区是 overflow-y:auto 的原生滚动容器，保留给它，别把任务列表滚动抢成缩放。
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('.card-body')) return;
      e.preventDefault();
      if (selectionRef.current || groupRef.current) return;
      const v = useBoard.getState().viewport;
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const next = Math.max(
        MIN_ZOOM,
        Math.min(MAX_ZOOM, v.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1))
      );
      const k = next / v.zoom;
      setViewport({
        zoom: next,
        x: mx - (mx - v.x) * k,
        y: my - (my - v.y) * k,
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [setViewport]);

  // capture 阶段先处理框选/组拖动，防止 Rnd 和任务拖拽同时启动。
  const onPointerDownCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || focusMode) return;
    const target = e.target as HTMLElement;
    if (target.closest('input, textarea, [contenteditable="true"]')) return;
    const el = ref.current!;
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault(); e.stopPropagation();
      selectionRef.current = {
        sx: e.clientX, sy: e.clientY, previous: selected,
        boxes: [...el.querySelectorAll<HTMLElement>('.card[data-project-id]')].map(card => {
          const r = card.getBoundingClientRect();
          return { id: card.dataset.projectId!, left: r.left, right: r.right, top: r.top, bottom: r.bottom };
        }),
      };
      setSelected(new Set());
      const r = el.getBoundingClientRect();
      setMarquee({ x: e.clientX - r.left, y: e.clientY - r.top, w: 0, h: 0 });
      suppressDoubleClick.current = Date.now() + 500;
      el.setPointerCapture(e.pointerId);
      return;
    }
    const id = target.closest<HTMLElement>('.card[data-project-id]')?.dataset.projectId;
    if (id && selected.has(id) && selected.size > 1 && target.closest('.card-header') && !target.closest('.no-drag')) {
      e.preventDefault(); e.stopPropagation();
      groupRef.current = { sx: e.clientX, sy: e.clientY, zoom: viewport.zoom,
        projects: projects.filter(p => selected.has(p.id)), delta: { x: 0, y: 0 } };
      setGroupPreview(new Map(groupRef.current.projects.map(p => [p.id, { x: p.x, y: p.y }])));
      el.setPointerCapture(e.pointerId);
      return;
    }
    if (!id || !selected.has(id)) setSelected(new Set());
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.button !== 1) return;
    // 卡片本体和缩放热区都不属于画布。
    // 手柄是 react-rnd 渲染的 .card 兄弟节点，只判断 .card 会漏掉它，
    // 结果点边缘想缩放时，pointerdown 被画布抢走并 setPointerCapture，缩放直接失效。
    if (hitsCard(e.target as HTMLElement)) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    panRef.current = { sx: e.clientX, sy: e.clientY, ox: viewport.x, oy: viewport.y };
    setPanning(true);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const selection = selectionRef.current;
    if (selection) {
      const left = Math.min(selection.sx, e.clientX), top = Math.min(selection.sy, e.clientY);
      const right = Math.max(selection.sx, e.clientX), bottom = Math.max(selection.sy, e.clientY);
      const r = ref.current!.getBoundingClientRect();
      setMarquee({ x: left - r.left, y: top - r.top, w: right - left, h: bottom - top });
      setSelected(new Set(selection.boxes.filter(b =>
        b.left <= right && b.right >= left && b.top <= bottom && b.bottom >= top).map(b => b.id)));
      return;
    }
    const group = groupRef.current;
    if (group) {
      group.delta = groupMoveDelta(group.projects, (e.clientX - group.sx) / group.zoom, (e.clientY - group.sy) / group.zoom);
      setGroupPreview(new Map(group.projects.map(p => [p.id, { x: p.x + group.delta.x, y: p.y + group.delta.y }])));
      return;
    }
    const p = panRef.current;
    if (!p) return;
    setViewport({ x: p.ox + (e.clientX - p.sx), y: p.oy + (e.clientY - p.sy) });
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const group = groupRef.current;
    if (group) moveProjects(group.projects.map(p => p.id), group.delta);
    if (selectionRef.current || group) suppressDoubleClick.current = Date.now() + 500;
    selectionRef.current = null; groupRef.current = null;
    setMarquee(null); setGroupPreview(null);
    panRef.current = null;
    setPanning(false);
    if (ref.current?.hasPointerCapture(e.pointerId)) ref.current.releasePointerCapture(e.pointerId);
  };

  const onDoubleClick = (e: React.MouseEvent) => {
    if (e.ctrlKey || e.metaKey || Date.now() < suppressDoubleClick.current) return;
    if (hitsCard(e.target as HTMLElement)) return;
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const x = (e.clientX - rect.left - viewport.x) / viewport.zoom;
    const y = (e.clientY - rect.top - viewport.y) / viewport.zoom;
    createProject({ x, y });
  };

  return (
    <div
      ref={ref}
      className={`viewport ${panning || groupPreview ? 'is-panning' : ''} ${marquee ? 'is-selecting' : ''}`}
      onPointerDownCapture={onPointerDownCapture}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={cancelGesture}
      onLostPointerCapture={cancelGesture}
      onDoubleClick={onDoubleClick}
    >
      <div
        className="canvas"
        style={{ transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})` }}
      >
        {projects.map((p) => (
          <Card key={p.id} project={p} zoom={viewport.zoom} selected={selected.has(p.id)} previewPosition={groupPreview?.get(p.id)} />
        ))}
        <CountdownCard zoom={viewport.zoom} />
      </div>
      {marquee && <div className="project-marquee" aria-hidden="true" style={{ left: marquee.x, top: marquee.y, width: marquee.w, height: marquee.h }} />}
    </div>
  );
}
