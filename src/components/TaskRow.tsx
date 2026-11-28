import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Archive, Check, Flag, GripVertical, Minus, Trash2 } from 'lucide-react';
import type { ID, Task } from '../domain/types';
import type { CheckState } from '../domain/selectors';
import { useBoard } from '../store/useBoardStore';
import { INDENT, MAX_DEPTH } from '../domain/constants';
import { levelOf, removeSubtree } from '../domain/outlineOps';

interface Props {
  task: Task;
  tasks: Task[];
  depth: number;
  projectId: ID;
  editing: boolean;
  focusMode: boolean;
  dim: boolean;
  check: CheckState;
  childInfo: { done: number; total: number } | null;
  onStartEdit: (id: ID) => void;
  onStopEdit: () => void;
  onEnter: (task: Task) => void;
  onHandleDown: (e: React.PointerEvent, task: Task) => void;
  registerRow: (id: ID, el: HTMLDivElement | null) => void;
}

export const TaskRow = memo(function TaskRow({
  task,
  tasks,
  depth,
  projectId,
  editing,
  focusMode,
  dim,
  check,
  childInfo,
  onStartEdit,
  onStopEdit,
  onEnter,
  onHandleDown,
  registerRow,
}: Props) {
  const setTaskText = useBoard((s) => s.setTaskText);
  const toggleDone = useBoard((s) => s.toggleDone);
  const toggleActive = useBoard((s) => s.toggleActive);
  const indentTask = useBoard((s) => s.indentTask);
  const outdentTask = useBoard((s) => s.outdentTask);
  const archiveTask = useBoard((s) => s.archiveTask);
  const deleteTask = useBoard((s) => s.deleteTask);
  const focusTask = useBoard((s) => s.focusTask);
  const emphasized = useBoard((s) => focusMode && s.ui.emphasizedTaskIds.has(task.id));
  const toggleTaskEmphasis = useBoard((s) => s.toggleTaskEmphasis);
  const [draft, setDraft] = useState(task.text);
  const taRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (editing) setDraft(task.text);
  }, [editing, task.text]);

  useLayoutEffect(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [draft, editing]);

  useEffect(() => {
    if (editing) {
      const el = taRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    }
  }, [editing]);

  useEffect(() => {
    if (!focusMode || !editing) return;
    if (draft !== task.text) setTaskText(projectId, task.id, draft);
    onStopEdit();
  }, [focusMode, editing, draft, task.text, projectId, task.id, setTaskText, onStopEdit]);

  const commit = () => {
    if (draft !== task.text) setTaskText(projectId, task.id, draft);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      commit();
      onEnter(task);
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      commit();
      if (e.shiftKey) outdentTask(projectId, task.id);
      else indentTask(projectId, task.id);
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      setDraft(task.text);
      onStopEdit();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'h') {
      e.preventDefault();
      toggleActive(projectId, task.id);
      return;
    }
    if (e.key === 'Backspace' && draft === '') {
      const level = levelOf(tasks, task.id);
      if (level > 0) {
        e.preventDefault();
        outdentTask(projectId, task.id);
      } else {
        const roots = tasks.filter((t) => t.parentId === null).sort((a, b) => a.order - b.order);
        if (roots.length > 1 && roots[0].id !== task.id) {
          e.preventDefault();
          const idx = roots.findIndex((r) => r.id === task.id);
          const prev = roots[idx - 1];
          const next = removeSubtree(tasks, task.id);
          useBoard.setState((s) => ({
            projects: s.projects.map((p) =>
              p.id === projectId ? { ...p, tasks: next, updatedAt: Date.now() } : p
            ),
          }));
          onStartEdit(prev.id);
        }
      }
    }
  };

  return (
    <div
      ref={(el) => registerRow(task.id, el)}
      className={[
        'task',
        task.active ? 'is-active' : '',
        task.done ? 'is-done' : '',
        dim ? 'is-dim' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ paddingLeft: 10 + depth * INDENT }}
      data-task-id={task.id}
      onMouseDown={focusMode ? undefined : () => focusTask(task.id)}
    >
      {Array.from({ length: Math.min(depth, MAX_DEPTH) }).map((_, i) => (
        <span key={i} className="task-guide" style={{ left: 10 + i * INDENT + 7 }} />
      ))}

      <button
        type="button"
        className={[
          'task-check',
          check === 'done' ? 'is-done' : '',
          check === 'partial' ? 'is-partial' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        onClick={(e) => {
          e.stopPropagation();
          toggleDone(projectId, task.id);
        }}
        aria-label={task.done ? '标记未完成' : '标记完成'}
      >
        {check === 'done' && <Check size={11} strokeWidth={3} />}
        {check === 'partial' && <Minus size={11} strokeWidth={3} />}
      </button>

      {focusMode ? (
        <button
          type="button"
          className="task-text task-focus-toggle"
          aria-pressed={emphasized}
          title={emphasized ? '取消突出' : '突出此任务'}
          onClick={() => toggleTaskEmphasis(task.id)}
        >
          {task.text || '新任务'}
        </button>
      ) : editing ? (
        <textarea
          ref={taRef}
          className="task-text"
          rows={1}
          value={draft}
          placeholder="新任务"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            commit();
            onStopEdit();
          }}
        />
      ) : (
        <div
          className="task-text"
          onClick={() => onStartEdit(task.id)}
          style={task.text ? undefined : { color: 'var(--text-muted)' }}
        >
          {task.text || '新任务'}
        </div>
      )}

      {childInfo && (
        <span className="task-meta">
          {childInfo.done}/{childInfo.total}
        </span>
      )}

      <button
        type="button"
        className={`task-flag ${task.active ? 'is-on' : ''}`}
        title="推进中 (Ctrl+H)"
        onClick={(e) => {
          e.stopPropagation();
          toggleActive(projectId, task.id);
        }}
      >
        <Flag size={12} strokeWidth={2} fill={task.active ? 'currentColor' : 'none'} />
      </button>

      <button
        type="button"
        className="task-archive"
        title="归档这条任务"
        onClick={(e) => {
          e.stopPropagation();
          archiveTask(projectId, task.id);
        }}
      >
        <Archive size={12} strokeWidth={2} />
      </button>

      <button
        type="button"
        className="task-delete"
        title="删除这条任务（不进归档池，可撤销）"
        onClick={(e) => {
          e.stopPropagation();
          deleteTask(projectId, task.id);
        }}
      >
        <Trash2 size={12} strokeWidth={2} />
      </button>

      <button
        type="button"
        className="task-handle"
        title="拖动排序"
        onPointerDown={(e) => onHandleDown(e, task)}
      >
        <GripVertical size={13} strokeWidth={2} />
      </button>
    </div>
  );
});
