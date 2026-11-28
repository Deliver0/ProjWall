import { useEffect } from 'react';
import { useBoard } from '../store/useBoardStore';
import { saveNow } from '../lib/boardFile';

export function useHotkeys() {
  const undo = useBoard((s) => s.undo);
  const redo = useBoard((s) => s.redo);
  const toggleFocusMode = useBoard((s) => s.toggleFocusMode);
  const openArchive = useBoard((s) => s.openArchive);
  const openCalendar = useBoard((s) => s.openCalendar);
  const openFlow = useBoard((s) => s.openFlow);
  const toggleActive = useBoard((s) => s.toggleActive);
  const fitView = useBoard((s) => s.fitView);
  const focusedTaskId = useBoard((s) => s.ui.focusedTaskId);
  const projects = useBoard((s) => s.projects);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      // Ctrl+S 必须拦下来：不拦就是浏览器的「网页另存为」，
      // 弹出来的对话框和看板数据毫无关系，用户会以为是在保存自己的进度。
      if (mod && key === 's') {
        e.preventDefault();
        void saveNow();
        return;
      }
      if (mod && key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
        return;
      }
      // Ctrl+0 是浏览器原生的「重置页面缩放」，必须拦下来，
      // 否则按下去页面缩放变了、画布却还在原地，看着更像出 bug
      if (mod && key === '0') {
        e.preventDefault();
        fitView();
        return;
      }
      if (mod && ((key === 'z' && e.shiftKey) || key === 'y')) {
        e.preventDefault();
        redo();
        return;
      }
      if (mod && e.shiftKey && key === 'f') {
        e.preventDefault();
        toggleFocusMode();
        return;
      }
      if (e.key === 'Escape') {
        openArchive(false);
        openCalendar(false);
        openFlow(null);
        return;
      }
      if (mod && key === 'h' && focusedTaskId) {
        const owner = projects.find((p) => p.tasks.some((t) => t.id === focusedTaskId));
        if (owner) {
          e.preventDefault();
          toggleActive(owner.id, focusedTaskId);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo, toggleFocusMode, openArchive, openCalendar, openFlow, toggleActive, fitView, focusedTaskId, projects]);
}
