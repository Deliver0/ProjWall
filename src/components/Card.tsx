import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Rnd } from 'react-rnd';
import { ChevronDown, ChevronUp, GitBranch, Plus, StickyNote, Trash2, UnfoldVertical } from 'lucide-react';
import type { ID, Project } from '../domain/types';
import { CARD_COLORS, GRID, HEADER_H, MAX_H, MAX_W, MIN_H, MIN_W } from '../domain/constants';
import { projectStats } from '../domain/selectors';
import { useBoard } from '../store/useBoardStore';
import { pointInTrash, pointOf } from '../lib/trash';
import { TaskList } from './TaskList';

interface Props {
  project: Project;
  zoom: number;
  selected?: boolean;
  previewPosition?: { x: number; y: number };
}

/** 卡片除内容外的固定开销：上下边框 + 标题栏 + 进度条 + 主体上下内边距 + 底部工具条 */
const CHROME_H = 2 + HEADER_H + 2 + 4 + 2 + 32;

export const Card = memo(function Card({ project, zoom, selected, previewPosition }: Props) {
  const commitGeometry = useBoard((s) => s.commitGeometry);
  const archiveProject = useBoard((s) => s.archiveProject);
  const deleteProject = useBoard((s) => s.deleteProject);
  const bringToFront = useBoard((s) => s.bringToFront);
  const renameProject = useBoard((s) => s.renameProject);
  const setProjectColor = useBoard((s) => s.setProjectColor);
  const setProjectNote = useBoard((s) => s.setProjectNote);
  const toggleCollapse = useBoard((s) => s.toggleCollapse);
  const openFlow = useBoard((s) => s.openFlow);
  const addTask = useBoard((s) => s.addTask);
  const setOverTrash = useBoard((s) => s.setOverTrash);
  const focusMode = useBoard((s) => s.settings.focusMode);
  const z = useBoard((s) => s.ui.z[project.id]);

  const [pos, setPos] = useState({ x: project.x, y: project.y });
  const [size, setSize] = useState({ w: project.w, h: project.h });
  const [dragging, setDragging] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(project.title);
  const [colorOpen, setColorOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [autoEditId, setAutoEditId] = useState<ID | null>(null);
  // 有备注就默认展开；没有就收起，不占空白。不持久化，刷新后按「有无内容」重新决定
  const [noteOpen, setNoteOpen] = useState(!!project.note);
  const [noteDraft, setNoteDraft] = useState(project.note);
  const draggingRef = useRef(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLDivElement>(null);
  const noteInputRef = useRef<HTMLTextAreaElement>(null);
  const noteTimer = useRef<number | undefined>(undefined);

  useLayoutEffect(() => {
    if (draggingRef.current) return;
    setPos({ x: project.x, y: project.y });
    setSize({ w: project.w, h: project.h });
  }, [project.x, project.y, project.w, project.h]);

  useEffect(() => {
    setTitleDraft(project.title);
  }, [project.title]);

  // 外部改动（撤销、导入）要反映到输入框，但绝不能覆盖正在输入的内容 ——
  // 停顿提交触发后 project.note 会变，如果此时无脑同步，刚敲的字会被回滚掉
  useEffect(() => {
    if (document.activeElement === noteInputRef.current) return;
    setNoteDraft(project.note);
  }, [project.note]);

  useEffect(() => {
    if (autoEditId && bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [autoEditId]);

  const commitNote = useCallback(() => {
    window.clearTimeout(noteTimer.current);
    if (noteDraft !== project.note) setProjectNote(project.id, noteDraft);
  }, [noteDraft, project.note, project.id, setProjectNote]);

  // 备注较长，光靠失焦提交会在直接关窗口时丢内容，补一个停顿提交
  useEffect(() => {
    if (noteDraft === project.note) return;
    window.clearTimeout(noteTimer.current);
    noteTimer.current = window.setTimeout(() => setProjectNote(project.id, noteDraft), 900);
    return () => window.clearTimeout(noteTimer.current);
  }, [noteDraft, project.note, project.id, setProjectNote]);

  // 备注框随内容长高，超过上限由 CSS 的 max-height 接管并出滚动条
  useLayoutEffect(() => {
    const el = noteInputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [noteOpen, noteDraft]);

  /**
   * 一键贴合高度：把卡片高度收到刚好装下所有任务（+ 备注）并吸附网格。
   * 量的是包在滚动区里的内层 div —— card-body 自己有 flex:1，
   * 卡片比内容高时它的 scrollHeight 会等于可视高度，量不出真实内容高度。
   */
  const fitHeight = () => {
    const content = contentRef.current;
    if (!content) return;
    const noteH = noteOpen ? noteRef.current?.offsetHeight ?? 0 : 0;
    const raw = CHROME_H + content.offsetHeight + noteH;
    const snapped = Math.ceil(raw / GRID) * GRID;
    commitGeometry(project.id, { h: snapped });
  };

  const stats = projectStats(project);
  const pct = stats.total ? Math.round((stats.done / stats.total) * 100) : 0;
  const dimmed = focusMode && stats.active === 0;
  // 聚焦临时展开折叠项目，确保推进任务不会因折叠而遗漏；不改保存的折叠状态。
  const collapsed = project.collapsed && !focusMode;

  const commitTitle = () => {
    const v = titleDraft.trim();
    if (v && v !== project.title) renameProject(project.id, v);
    else setTitleDraft(project.title);
    setEditingTitle(false);
  };

  return (
    <Rnd
      scale={zoom}
      className={collapsed ? 'is-collapsed' : undefined}
      position={previewPosition ?? pos}
      size={{ width: size.w, height: collapsed ? 40 : size.h }}
      dragGrid={[GRID, GRID]}
      resizeGrid={[GRID, GRID]}
      bounds="parent"
      minWidth={MIN_W}
      maxWidth={MAX_W}
      minHeight={collapsed ? 40 : MIN_H}
      maxHeight={MAX_H}
      disableDragging={focusMode}
      enableResizing={!collapsed && !focusMode}
      dragHandleClassName="card-header"
      cancel=".no-drag"
      // 八向缩放热区。react-rnd 自带：边外扩 5px、角外扩 10px。
      // 角默认是 20x20，会向内侵入 10px 压住右下角的"添加任务"，
      // 这里收紧到 16x16，保持外扩 10px 但只内侵 6px。
      resizeHandleClasses={{
        top: 'rz rz-n',
        right: 'rz rz-e',
        bottom: 'rz rz-s',
        left: 'rz rz-w',
        topLeft: 'rz rz-nw',
        topRight: 'rz rz-ne',
        bottomLeft: 'rz rz-sw',
        bottomRight: 'rz rz-se',
      }}
      resizeHandleStyles={{
        topLeft: { width: 16, height: 16, left: -10, top: -10 },
        topRight: { width: 16, height: 16, right: -10, top: -10 },
        bottomLeft: { width: 16, height: 16, left: -10, bottom: -10 },
        bottomRight: { width: 16, height: 16, right: -10, bottom: -10 },
      }}
      style={{ zIndex: previewPosition ? 100000 + (z ?? project.z) : z ?? project.z }}
      onDragStart={() => {
        draggingRef.current = true;
        setDragging(true);
        bringToFront(project.id);
        setColorOpen(false);
      }}
      onDrag={(e, d) => {
        setPos({ x: d.x, y: d.y });
        const p = pointOf(e);
        setOverTrash(!!p && pointInTrash(p.x, p.y));
      }}
      onDragStop={(e, d) => {
        draggingRef.current = false;
        setDragging(false);
        setOverTrash(false);
        setPos({ x: d.x, y: d.y });
        const p = pointOf(e);
        if (p && pointInTrash(p.x, p.y)) archiveProject(project.id);
        else commitGeometry(project.id, { x: d.x, y: d.y });
      }}
      onResizeStart={() => {
        draggingRef.current = true;
        setDragging(true);
        bringToFront(project.id);
      }}
      onResizeStop={(_e, _dir, ref, _delta, position) => {
        draggingRef.current = false;
        setDragging(false);
        const w = ref.offsetWidth;
        const h = ref.offsetHeight;
        setSize({ w, h });
        setPos({ x: position.x, y: position.y });
        commitGeometry(project.id, { w, h, x: position.x, y: position.y });
      }}
    >
      <div
        className={[
          'card',
          selected && !focusMode ? 'is-selected' : '',
          focusMode ? 'is-focus' : '',
          dragging ? 'is-dragging' : '',
          dimmed ? 'is-dim' : '',
          stats.active > 0 ? 'has-active' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        data-project-id={project.id}
      >
        <div className="card-header card-drag-handle" style={{ position: 'relative' }}>
          {confirmDelete ? (
            // 真删除不可逆（只留 Ctrl+Z），所以确认放在标题栏里就地做，不弹窗
            <div className="card-confirm no-drag">
              <span className="card-confirm-text">永久删除？</span>
              <button type="button" className="mini-btn" onClick={() => setConfirmDelete(false)}>
                取消
              </button>
              <button
                type="button"
                className="mini-btn is-danger"
                onClick={() => deleteProject(project.id)}
              >
                删除
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                className="card-dot no-drag"
                style={{ background: project.color ?? 'var(--text-muted)' }}
                title="项目颜色"
                onClick={(e) => {
                  e.stopPropagation();
                  setColorOpen((v) => !v);
                }}
              />
              {colorOpen && (
                <div className="color-pop no-drag" onMouseDown={(e) => e.stopPropagation()}>
                  {CARD_COLORS.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      className="color-swatch"
                      style={{ background: c.value }}
                      title={c.name}
                      onClick={() => {
                        setProjectColor(project.id, c.value);
                        setColorOpen(false);
                      }}
                    />
                  ))}
                  <button
                    type="button"
                    className="color-swatch"
                    style={{ background: 'var(--paper-hi)' }}
                    title="无颜色"
                    onClick={() => {
                      setProjectColor(project.id, null);
                      setColorOpen(false);
                    }}
                  />
                </div>
              )}

              {editingTitle ? (
                <input
                  className="card-title no-drag"
                  value={titleDraft}
                  autoFocus
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onBlur={commitTitle}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitTitle();
                    if (e.key === 'Escape') {
                      setTitleDraft(project.title);
                      setEditingTitle(false);
                    }
                  }}
                />
              ) : (
                <div
                  className="card-title"
                  onDoubleClick={() => setEditingTitle(true)}
                  title={project.title}
                >
                  {project.title}
                </div>
              )}

              {stats.active > 0 && (
                <span className="card-active-count">
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: 3,
                      background: 'var(--accent)',
                      display: 'inline-block',
                    }}
                  />
                  {stats.active}
                </span>
              )}

              {(
                <button
                  type="button"
                  className="icon-btn no-drag flow-open-btn"
                  style={{ width: 22, height: 22 }}
                  title="打开流程图（每个节点对应一条任务）"
                  aria-label="打开流程图"
                  onClick={(e) => {
                    e.stopPropagation();
                    openFlow(project.id);
                  }}
                >
                  <GitBranch size={13} />
                </button>
              )}

              <span className="card-progress-text">
                {stats.done} / {stats.total}
              </span>

              <button
                type="button"
                className="icon-btn is-danger card-delete no-drag"
                style={{ width: 22, height: 22 }}
                title="永久删除项目（不进归档池）"
                onClick={(e) => {
                  e.stopPropagation();
                  setColorOpen(false);
                  setConfirmDelete(true);
                }}
              >
                <Trash2 size={13} />
              </button>

              <button
                type="button"
                className="icon-btn no-drag"
                style={{ width: 22, height: 22 }}
                title={collapsed ? '展开' : '折叠'}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleCollapse(project.id);
                }}
              >
                {collapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
              </button>
            </>
          )}
        </div>

        {!collapsed && (
          <>
            <div className="card-progress">
              <i style={{ width: `${pct}%` }} />
            </div>
            <div className="card-body" ref={bodyRef}>
              <div ref={contentRef}>
                <TaskList
                  project={project}
                  zoom={zoom}
                  autoEditId={autoEditId}
                  onAutoEditDone={() => setAutoEditId(null)}
                />
              </div>
            </div>

            {noteOpen && (
              <div className="card-note no-drag" ref={noteRef}>
                <textarea
                  ref={noteInputRef}
                  className="card-note-input"
                  value={noteDraft}
                  rows={1}
                  placeholder="项目备注：长期参考的背景、结论、待确认项"
                  onChange={(e) => setNoteDraft(e.target.value)}
                  onBlur={commitNote}
                  onKeyDown={(e) => {
                    // Esc 收起备注区，Ctrl/Cmd+Enter 提交后失焦
                    if (e.key === 'Escape') {
                      commitNote();
                      (e.target as HTMLTextAreaElement).blur();
                    }
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                      commitNote();
                      (e.target as HTMLTextAreaElement).blur();
                    }
                  }}
                />
              </div>
            )}

            <div className="card-foot">
              <button
                type="button"
                className="card-add no-drag"
                onClick={() => setAutoEditId(addTask(project.id))}
              >
                <Plus size={13} />
                添加任务
              </button>
              <button
                type="button"
                className={`card-tool no-drag ${noteOpen ? 'is-on' : ''}`}
                title={noteOpen ? '收起项目备注' : '项目备注'}
                onClick={() => {
                  if (noteOpen) {
                    commitNote();
                    setNoteOpen(false);
                  } else {
                    setNoteOpen(true);
                    // 等 textarea 挂载后再聚焦
                    requestAnimationFrame(() => noteInputRef.current?.focus());
                  }
                }}
              >
                <StickyNote size={13} />
              </button>
              <button
                type="button"
                className="card-tool no-drag"
                title="高度贴合内容（自动吸附网格）"
                onClick={fitHeight}
              >
                <UnfoldVertical size={13} />
              </button>
            </div>
          </>
        )}
      </div>
    </Rnd>
  );
});
