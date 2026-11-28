import { useMemo, useState } from 'react';
import { CheckSquare, FolderClosed, RotateCcw, Search, Trash2, X } from 'lucide-react';
import type { ArchivedItem } from '../domain/types';
import { useBoard } from '../store/useBoardStore';

const DAY = 86400000;

function startOfToday() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function bucketOf(ts: number): string {
  const today = startOfToday();
  if (ts >= today) return '今天';
  if (ts >= today - 6 * DAY) return '本周';
  if (ts >= today - 29 * DAY) return '本月';
  return '更早';
}

function fmt(ts: number) {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function ArchivePanel() {
  const open = useBoard((s) => s.ui.archiveOpen);
  const archives = useBoard((s) => s.archives);
  const openArchive = useBoard((s) => s.openArchive);
  const restore = useBoard((s) => s.restoreArchive);
  const purge = useBoard((s) => s.purgeArchive);

  const [kind, setKind] = useState<'all' | 'project' | 'task'>('all');
  const [q, setQ] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const kw = q.trim().toLowerCase();
    return archives.filter((a) => {
      if (kind !== 'all' && a.kind !== kind) return false;
      if (!kw) return true;
      return (
        a.title.toLowerCase().includes(kw) ||
        a.sourceProjectTitle.toLowerCase().includes(kw) ||
        (a.payload.kind === 'task' && a.payload.path.join(' ').toLowerCase().includes(kw))
      );
    });
  }, [archives, kind, q]);

  const buckets = useMemo(() => {
    const order = ['今天', '本周', '本月', '更早'];
    return order
      .map((b) => {
        const items = filtered.filter((i) => bucketOf(i.archivedAt) === b);
        const byProject = new Map<string, ArchivedItem[]>();
        for (const it of items) {
          const key = it.sourceProjectTitle || '未命名项目';
          const arr = byProject.get(key);
          if (arr) arr.push(it);
          else byProject.set(key, [it]);
        }
        const groups = [...byProject.entries()].map(([name, list]) => ({
          name,
          list: list.sort((a, b) => b.archivedAt - a.archivedAt),
        }));
        return { bucket: b, groups, count: items.length };
      })
      .filter((b) => b.count > 0);
  }, [filtered]);

  const weekStart = startOfToday() - 6 * DAY;
  const weekItems = archives.filter((a) => a.archivedAt >= weekStart);
  const weekProjects = weekItems.filter((a) => a.kind === 'project').length;
  const weekTasks = weekItems.filter((a) => a.kind === 'task').length;

  if (!open) return null;

  return (
    <>
      <div className="archive-mask" onClick={() => openArchive(false)} />
      <aside className="archive-panel" role="dialog" aria-label="归档池">
        <div className="archive-head">
          <div className="archive-title">
            <span>归档池</span>
            <button className="icon-btn" onClick={() => openArchive(false)} aria-label="关闭">
              <X size={16} />
            </button>
          </div>
          <div className="archive-stats">
            <span>
              本周归档 <b>{weekProjects}</b> 个项目
            </span>
            <span>
              <b>{weekTasks}</b> 条任务
            </span>
            <span>
              共 <b>{archives.length}</b> 条
            </span>
          </div>
          <div className="archive-filters">
            <button
              className={`chip ${kind === 'all' ? 'is-on' : ''}`}
              onClick={() => setKind('all')}
            >
              全部
            </button>
            <button
              className={`chip ${kind === 'project' ? 'is-on' : ''}`}
              onClick={() => setKind('project')}
            >
              项目
            </button>
            <button
              className={`chip ${kind === 'task' ? 'is-on' : ''}`}
              onClick={() => setKind('task')}
            >
              任务
            </button>
            <div style={{ position: 'relative', flex: 1 }}>
              <Search
                size={12}
                style={{ position: 'absolute', left: 9, top: 7, color: 'var(--text-muted)' }}
              />
              <input
                className="archive-search"
                style={{ paddingLeft: 26, width: '100%' }}
                placeholder="搜索标题、来源项目…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="archive-list">
          {buckets.length === 0 && (
            <div className="empty">
              {archives.length === 0
                ? '还没有归档记录。把卡片或任务拖进右下角的垃圾箱试试。'
                : '没有匹配的记录'}
            </div>
          )}
          {buckets.map((b) => (
            <div className="bucket" key={b.bucket}>
              <div className="bucket-title">{b.bucket}</div>
              {b.groups.map((g) => (
                <div key={g.name}>
                  <div className="group-title">
                    <span
                      style={{
                        width: 5,
                        height: 5,
                        borderRadius: 3,
                        background: 'var(--rule-strong)',
                        display: 'inline-block',
                      }}
                    />
                    {g.name}
                    <span style={{ color: 'var(--text-muted)' }}>{g.list.length}</span>
                  </div>
                  {g.list.map((item) => (
                    <div className="arc-item" key={item.id}>
                      <div className="arc-icon">
                        {item.kind === 'project' ? (
                          <FolderClosed size={13} />
                        ) : (
                          <CheckSquare size={13} />
                        )}
                      </div>
                      <div className="arc-main">
                        <div className="arc-name">{item.title}</div>
                        <div className="arc-sub">
                          {item.payload.kind === 'task' && item.payload.path.length > 0 && (
                            <span>{item.payload.path.join(' › ')} ›</span>
                          )}
                          <span>{fmt(item.archivedAt)}</span>
                          {item.stats.total > 0 && (
                            <span>
                              {item.stats.done}/{item.stats.total} 完成
                            </span>
                          )}
                          {item.stats.active > 0 && (
                            <span style={{ color: 'var(--accent)' }}>● 推进中</span>
                          )}
                        </div>
                      </div>
                      <div className="arc-actions">
                        <button
                          className="icon-btn"
                          title="恢复到墙上"
                          onClick={() => restore(item.id)}
                        >
                          <RotateCcw size={13} />
                        </button>
                        {confirmId === item.id ? (
                          <button
                            className="icon-btn is-danger"
                            title="再点一次永久删除"
                            style={{ width: 'auto', padding: '0 6px', fontSize: 11 }}
                            onClick={() => {
                              purge(item.id);
                              setConfirmId(null);
                            }}
                          >
                            确认删除
                          </button>
                        ) : (
                          <button
                            className="icon-btn is-danger"
                            title="永久删除"
                            onClick={() => setConfirmId(item.id)}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>
      </aside>
    </>
  );
}
