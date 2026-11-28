import { useEffect } from 'react';
import { useBoard } from '../store/useBoardStore';

export function Toast() {
  const toast = useBoard((s) => s.ui.toast);
  const dismiss = useBoard((s) => s.dismissToast);
  const restore = useBoard((s) => s.restoreArchive);
  const undo = useBoard((s) => s.undo);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(dismiss, 5000);
    return () => window.clearTimeout(t);
  }, [toast?.id, dismiss]);

  if (!toast) return null;

  return (
    <div className="toast" role="status">
      <span>{toast.text}</span>
      {toast.archiveId && (
        <button
          onClick={() => {
            restore(toast.archiveId!);
            dismiss();
          }}
        >
          撤销
        </button>
      )}
      {/* 真删除没有归档条目可恢复，撤销走历史回退（等价于 Ctrl+Z） */}
      {toast.undo && (
        <button
          onClick={() => {
            undo();
            dismiss();
          }}
        >
          撤销
        </button>
      )}
    </div>
  );
}
