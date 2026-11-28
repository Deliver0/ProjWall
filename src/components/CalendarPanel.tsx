import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { monthGrid, monthPrefix, shiftMonth, todayKey, WEEKDAYS } from '../domain/calendar';
import { useBoard } from '../store/useBoardStore';

/**
 * 月历备注面板。
 *
 * 一格一天，点开就地写字（比如「数学期中考试」）。
 * 默认停在本月，左右箭头可以翻月 —— 不留翻月的话，上个月的备注就再也够不着了。
 */
export function CalendarPanel() {
  const open = useBoard((s) => s.ui.calendarOpen);
  const calendar = useBoard((s) => s.calendar);
  const setDayNote = useBoard((s) => s.setDayNote);
  const openCalendar = useBoard((s) => s.openCalendar);

  const [view, setView] = useState(() => {
    const n = new Date();
    return { year: n.getFullYear(), month: n.getMonth() };
  });
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const taRef = useRef<HTMLTextAreaElement>(null);
  // Esc 取消时，输入框随后失焦会再触发一次 onBlur，不拦一下会把刚丢掉的内容又写回去
  const cancelledRef = useRef(false);

  const grid = useMemo(() => monthGrid(view.year, view.month), [view.year, view.month]);
  const today = todayKey();
  const prefix = monthPrefix(view.year, view.month);
  const monthCount = useMemo(
    () => Object.keys(calendar).filter((k) => k.startsWith(prefix) && calendar[k]).length,
    [calendar, prefix]
  );

  // 输入框随内容长高，超过格子上限由 CSS 接管
  useLayoutEffect(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [draft, editing]);

  if (!open) return null;

  const startEdit = (key: string) => {
    cancelledRef.current = false;
    setDraft(calendar[key] ?? '');
    setEditing(key);
  };

  const commit = (key: string) => {
    setDayNote(key, draft);
    setEditing(null);
  };

  const jumpToday = () => {
    const n = new Date();
    setView({ year: n.getFullYear(), month: n.getMonth() });
  };

  return (
    <>
      <div className="cal-mask" onClick={() => openCalendar(false)} />
      <div className="cal-panel" role="dialog" aria-label="日历备注">
        <div className="cal-head">
          <div className="cal-heading">
            <span className="cal-month">
              {view.year} 年 {view.month + 1} 月
            </span>
            <span className="cal-sub">
              {monthCount ? `本月 ${monthCount} 条备注` : '点格子写备注'}
            </span>
          </div>
          <div className="cal-nav">
            <button
              type="button"
              className="cal-nav-btn"
              title="上个月"
              onClick={() => setView((v) => shiftMonth(v.year, v.month, -1))}
            >
              <ChevronLeft size={22} />
            </button>
            <button type="button" className="cal-today-btn" onClick={jumpToday}>
              今天
            </button>
            <button
              type="button"
              className="cal-nav-btn"
              title="下个月"
              onClick={() => setView((v) => shiftMonth(v.year, v.month, 1))}
            >
              <ChevronRight size={22} />
            </button>
            <span className="cal-nav-sep" />
            <button
              type="button"
              className="icon-btn"
              onClick={() => openCalendar(false)}
              aria-label="关闭"
            >
              <X size={24} />
            </button>
          </div>
        </div>

        <div className="cal-weekdays">
          {WEEKDAYS.map((w, i) => (
            <span key={w} className={i >= 5 ? 'is-weekend' : undefined}>
              {w}
            </span>
          ))}
        </div>

        <div className="cal-grid">
          {Array.from({ length: grid.lead }).map((_, i) => (
            <div key={`lead-${i}`} className="cal-day is-blank" />
          ))}
          {grid.days.map((d) => {
            const note = calendar[d.key] ?? '';
            const isToday = d.key === today;
            const isEditing = editing === d.key;
            return (
              <div
                key={d.key}
                className={[
                  'cal-day',
                  isToday ? 'is-today' : '',
                  d.weekday >= 5 ? 'is-weekend' : '',
                  note ? 'has-note' : '',
                  isEditing ? 'is-editing' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => {
                  if (!isEditing) startEdit(d.key);
                }}
                title={note || undefined}
              >
                <span className="cal-num">{d.day}</span>
                {isEditing ? (
                  <textarea
                    ref={taRef}
                    className="cal-input"
                    value={draft}
                    autoFocus
                    placeholder="写点什么…"
                    onChange={(e) => setDraft(e.target.value)}
                    onBlur={() => {
                      if (cancelledRef.current) {
                        cancelledRef.current = false;
                        return;
                      }
                      commit(d.key);
                    }}
                    onKeyDown={(e) => {
                      // Enter 存盘，Shift+Enter 换行；Esc 丢掉这次的改动、只退编辑不关面板
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        commit(d.key);
                      } else if (e.key === 'Escape') {
                        e.stopPropagation();
                        cancelledRef.current = true;
                        setEditing(null);
                      }
                    }}
                  />
                ) : (
                  note && <span className="cal-note">{note}</span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
