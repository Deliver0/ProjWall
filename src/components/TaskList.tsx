import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ID, Project, Task } from '../domain/types';
import { flatten, resolveDrop, subtreeIds } from '../domain/outlineOps';
import { childrenOf } from '../domain/outlineOps';
import { checkState } from '../domain/selectors';
import { useBoard } from '../store/useBoardStore';
import { INDENT } from '../domain/constants';
import { pointInTrash } from '../lib/trash';
import { TaskRow } from './TaskRow';

interface Props {
  project: Project;
  zoom: number;
  autoEditId: ID | null;
  onAutoEditDone: () => void;
}

/** 拖到别的项目卡上时的投放预览 */
interface CrossDrop {
  projectId: ID;
  title: string;
  /** 目标卡片在视口里的矩形，用来画高亮框 */
  card: { x: number; y: number; w: number; h: number };
  /** 插入线相对卡片顶部的偏移；折叠的卡片没有列表，就不画线 */
  lineTop: number | null;
  /** 标签浮在卡片上方还是压在卡片顶部：贴视口顶端时没地方浮，只能放进卡片里 */
  badgeAbove: boolean;
  parentId: ID | null;
  afterId: ID | null;
}

/**
 * 屏幕坐标命中哪张项目卡。
 * 缩放热区（.rz）是 .card 的兄弟节点而不是子节点，直接 closest 会漏掉，
 * 所以命中不了时再退回 .react-rnd 里找。
 */
function projectAt(x: number, y: number): { id: ID; el: HTMLElement } | null {
  const el = document.elementFromPoint(x, y) as HTMLElement | null;
  if (!el) return null;
  const card = (el.closest('[data-project-id]') ??
    el.closest('.react-rnd')?.querySelector('[data-project-id]')) as HTMLElement | null;
  const id = card?.dataset.projectId;
  return id ? { id, el: card! } : null;
}

/** 卡片边框 1 + card-body 左内边距 6 + 任务行左内边距 10，都是画布单位 */
const LIST_INSET = 1 + 6 + 10;

export function TaskList({ project, zoom, autoEditId, onAutoEditDone }: Props) {
  const addTask = useBoard((s) => s.addTask);
  const moveTask = useBoard((s) => s.moveTask);
  const moveTaskToProject = useBoard((s) => s.moveTaskToProject);
  const archiveTask = useBoard((s) => s.archiveTask);
  const setOverTrash = useBoard((s) => s.setOverTrash);
  const focusMode = useBoard((s) => s.settings.focusMode);

  const [editingId, setEditingId] = useState<ID | null>(null);
  const [dragId, setDragId] = useState<ID | null>(null);
  const [dropAt, setDropAt] = useState<{ index: number; depth: number } | null>(null);
  const [cross, setCross] = useState<CrossDrop | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const rowEls = useRef(new Map<ID, HTMLDivElement>());
  const dropRef = useRef<{ index: number; depth: number } | null>(null);
  const crossRef = useRef<CrossDrop | null>(null);

  const registerRow = useCallback((id: ID, el: HTMLDivElement | null) => {
    if (el) rowEls.current.set(id, el);
    else rowEls.current.delete(id);
  }, []);

  const rows = useMemo(() => flatten(project.tasks), [project.tasks]);

  const hidden = useMemo(() => {
    if (!dragId) return null;
    return new Set(subtreeIds(project.tasks, dragId));
  }, [dragId, project.tasks]);

  const displayRows = useMemo(
    () => (hidden ? rows.filter((r) => !hidden.has(r.task.id)) : rows),
    [rows, hidden]
  );

  useEffect(() => {
    if (autoEditId) {
      setEditingId(autoEditId);
      onAutoEditDone();
    }
  }, [autoEditId, onAutoEditDone]);

  const onEnter = (task: Task) => {
    const id = addTask(project.id, task.id);
    setEditingId(id);
  };

  /**
   * 算出「松手会插到目标项目的哪里」。
   * 目标项目的行元素直接按 DOM 顺序取 —— 那边不存在被拖隐藏的行，顺序和 flatten 一致。
   */
  const resolveCross = (el: HTMLElement, id: ID, x: number, y: number): CrossDrop | null => {
    const target = useBoard.getState().projects.find((p) => p.id === id);
    if (!target) return null;

    const rect = el.getBoundingClientRect();
    const bodyEl = el.querySelector('.card-body') as HTMLElement | null;
    const rowElsIn = Array.from(el.querySelectorAll<HTMLElement>('[data-task-id]'));
    const targetRows = flatten(target.tasks);

    // 折叠的卡片没有列表可参照，直接挂到末尾
    let index = bodyEl ? rowElsIn.length : targetRows.length;
    if (bodyEl) {
      for (let i = 0; i < rowElsIn.length; i++) {
        const r = rowElsIn[i].getBoundingClientRect();
        if (y < r.top + r.height / 2) {
          index = i;
          break;
        }
      }
    }

    // 层级按横向偏移算：所有尺寸都是画布单位，要乘 zoom 换回屏幕像素
    const baseLeft = rect.left + LIST_INSET * zoom;
    const depth = Math.max(0, Math.round((x - baseLeft) / (INDENT * zoom)));
    const at = resolveDrop(targetRows, index, depth);

    let lineTop: number | null = null;
    if (bodyEl) {
      const last = rowElsIn[rowElsIn.length - 1];
      const top =
        index < rowElsIn.length
          ? rowElsIn[index].getBoundingClientRect().top
          : last
            ? last.getBoundingClientRect().bottom
            : bodyEl.getBoundingClientRect().top + 4;
      // 列表可能滚过，插入线要夹在可见区域内，否则会跑到卡片外面去
      const band = bodyEl.getBoundingClientRect();
      const minTop = band.top - rect.top + 1;
      const maxTop = band.bottom - rect.top - 1;
      lineTop = Math.max(minTop, Math.min(maxTop, top - rect.top));
    }

    return {
      projectId: target.id,
      title: target.title,
      card: { x: rect.left, y: rect.top, w: rect.width, h: rect.height },
      lineTop,
      badgeAbove: rect.top > 36,
      parentId: at.parentId,
      afterId: at.afterId,
    };
  };

  const onHandleDown = (e: React.PointerEvent, task: Task) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const id = task.id;
    const sub = new Set(subtreeIds(project.tasks, id));
    const vis = flatten(project.tasks).filter((r) => !sub.has(r.task.id));
    let started = false;
    setDragId(id);

    // 源卡片的矩形在拖拽期间不会变，抓一次就够
    const srcRect =
      containerRef.current?.closest('[data-project-id]')?.getBoundingClientRect() ?? null;
    const insideCard = (x: number, y: number) =>
      !!srcRect && x >= srcRect.left && x <= srcRect.right && y >= srcRect.top && y <= srcRect.bottom;

    // 拖拽全程统一光标：抓取中 / 这里放开没效果
    const root = document.documentElement;
    let cursor: 'move' | 'out' | null = null;
    const setCursor = (mode: 'move' | 'out' | null) => {
      if (cursor === mode) return;
      cursor = mode;
      root.classList.toggle('is-task-dragging', mode === 'move');
      root.classList.toggle('is-task-drag-out', mode === 'out');
    };

    const clearCross = () => {
      if (!crossRef.current) return;
      crossRef.current = null;
      setCross(null);
    };

    const teardown = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', onCancel);
      setCursor(null);
      setDragId(null);
      setDropAt(null);
      setOverTrash(false);
      crossRef.current = null;
      setCross(null);
    };

    const move = (ev: PointerEvent) => {
      if (!started) {
        // 两个轴都要看：往隔壁卡片拖主要是横向位移，只比 Y 会一直不启动
        if (Math.abs(ev.clientX - startX) < 4 && Math.abs(ev.clientY - startY) < 4) return;
        started = true;
      }
      if (pointInTrash(ev.clientX, ev.clientY)) {
        setOverTrash(true);
        dropRef.current = null;
        setDropAt(null);
        clearCross();
        setCursor('move');
        return;
      }
      setOverTrash(false);

      // 悬停在别的项目卡上：走跨项目投放，自己列表的插入线要让位
      const hit = projectAt(ev.clientX, ev.clientY);
      if (hit && hit.id !== project.id) {
        const next = resolveCross(hit.el, hit.id, ev.clientX, ev.clientY);
        if (next) {
          crossRef.current = next;
          setCross(next);
          dropRef.current = null;
          setDropAt(null);
          setCursor('move');
          return;
        }
      }
      clearCross();

      // 已经离开源卡片，又不是别的卡：不给落点。
      // 否则往隔壁卡片拖、差一点没对准，任务会在原来的项目里悄悄换个位置。
      if (!insideCard(ev.clientX, ev.clientY)) {
        dropRef.current = null;
        setDropAt(null);
        setCursor('out');
        return;
      }
      setCursor('move');

      let index = vis.length;
      for (let i = 0; i < vis.length; i++) {
        const el = rowEls.current.get(vis[i].task.id);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (ev.clientY < r.top + r.height / 2) {
          index = i;
          break;
        }
      }
      const cont = containerRef.current;
      const baseLeft = cont ? cont.getBoundingClientRect().left + 10 * zoom : ev.clientX;
      const depth = Math.max(0, Math.round((ev.clientX - baseLeft) / (INDENT * zoom)));
      const d = { index, depth };
      dropRef.current = d;
      setDropAt(d);
    };

    const up = (ev: PointerEvent) => {
      // 先把结果取出来，teardown 会把 refs 清掉
      const target = crossRef.current;
      const d = dropRef.current;
      const wasStarted = started;
      teardown();
      dropRef.current = null;
      if (!wasStarted) return;
      if (pointInTrash(ev.clientX, ev.clientY)) {
        archiveTask(project.id, id);
        return;
      }
      if (target) {
        moveTaskToProject(project.id, id, target.projectId, target.parentId, target.afterId);
        return;
      }
      // 拖到卡片外又松手：没有任何落点，任务原地不动
      if (!d) return;
      const t = resolveDrop(vis, d.index, d.depth);
      moveTask(project.id, id, t.parentId, t.afterId);
    };

    // 指针被系统抢走（切窗口、触摸被取消）时只收尾，不执行投放
    const onCancel = () => teardown();

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', onCancel);
  };

  return (
    <div ref={containerRef} className="pb-1">
      {displayRows.map((row, i) => {
        const kids = childrenOf(project.tasks, row.task.id);
        const doneKids = kids.filter((k) => k.done).length;
        return (
          <div key={row.task.id}>
            {dropAt?.index === i && (
              <div className="drop-line" style={{ marginLeft: 10 + dropAt.depth * INDENT }} />
            )}
            <TaskRow
              task={row.task}
              tasks={project.tasks}
              depth={row.depth}
              projectId={project.id}
              editing={editingId === row.task.id}
              focusMode={focusMode}
              dim={focusMode && !row.task.active}
              check={checkState(project.tasks, row.task)}
              childInfo={kids.length ? { done: doneKids, total: kids.length } : null}
              onStartEdit={setEditingId}
              onStopEdit={() => setEditingId(null)}
              onEnter={onEnter}
              onHandleDown={onHandleDown}
              registerRow={registerRow}
            />
          </div>
        );
      })}
      {dropAt?.index === displayRows.length && (
        <div className="drop-line" style={{ marginLeft: 10 + dropAt.depth * INDENT }} />
      )}
      {displayRows.length === 0 && (
        <div className="px-3 py-4 text-[12px]" style={{ color: 'var(--text-muted)' }}>还没有任务，点下面「添加任务」</div>
      )}

      {/*
        高亮框必须挂在 body 上：.canvas 带 transform，会成为 fixed 元素的包含块，
        留在卡片里的话坐标会被缩放和平移一起带走，框就对不上目标卡片了。
      */}
      {cross &&
        createPortal(
          <div
            className="drop-target"
            style={{
              left: cross.card.x,
              top: cross.card.y,
              width: cross.card.w,
              height: cross.card.h,
            }}
          >
            <span className={`drop-target-badge${cross.badgeAbove ? ' is-above' : ''}`}>
              移到「{cross.title}」
            </span>
            {cross.lineTop !== null && (
              <span className="drop-target-line" style={{ top: cross.lineTop }} />
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
