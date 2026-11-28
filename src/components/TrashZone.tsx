import { useBoard } from '../store/useBoardStore';

export function TrashZone() {
  const over = useBoard((s) => s.ui.overTrash);
  const openArchive = useBoard((s) => s.openArchive);
  const count = useBoard((s) => s.archives.length);

  return (
    <div
      id="trash-zone"
      className={`trash ${over ? 'is-over' : ''}`}
      onClick={() => openArchive(true)}
      title="拖到这里归档 / 点击查看归档池"
    >
      <svg className="trash-outline" viewBox="0 0 64 76" fill="none" aria-hidden="true">
        <path className="trash-body" d="M15 24 18 65Q18.3 69 22 69H42Q45.7 69 46 65L49 24Z" />
        <path d="M11 18H53M24 18V12Q24 9 27 9H37Q40 9 40 12V18" />
      </svg>
      <span className="trash-label">{over ? '松手归档' : '归档'}</span>
      {count > 0 && <span className="trash-badge">{count}</span>}
    </div>
  );
}
