import { useEffect, useRef, useState } from 'react';
import { Rnd } from 'react-rnd';
import { X } from 'lucide-react';
import { GRID } from '../domain/constants';
import {
  MAX_MINUTES,
  MIN_MINUTES,
  MINUTE,
  arcProgress,
  formatRemain,
  phaseOf,
  piePath,
  progressOf,
  urgencyOf,
} from '../domain/timer';
import { remainOf, useTimer } from '../store/useTimerStore';
import { useBoard } from '../store/useBoardStore';

const R = 46;
const C = 50;

/** 卡片可拖边改尺寸。下限取「两个等宽按钮刚好放得下」的宽度 */
const MIN_W = 208;
const MIN_H = 240;
const MAX_W = 520;
const MAX_H = 760;

export function CountdownCard({ zoom }: { zoom: number }) {
  const t = useTimer();
  const [now, setNow] = useState(() => Date.now());
  const [draft, setDraft] = useState(() => String(Math.round(t.durationMs / MINUTE)));
  const inputRef = useRef<HTMLInputElement>(null);

  const running = t.endAt !== null;
  const remain = remainOf(t, now);
  const remainRatio = progressOf(remain, t.durationMs);
  const urgency = urgencyOf(remainRatio, remain);
  const phase = phaseOf(t, remain);

  /**
   * 运行中按 ~10fps 刷新。用 rAF 而不是 setInterval，后台标签页会被浏览器自动挂起，
   * 回到前台时靠时间戳立刻算出正确剩余量，不会像自减那样少走一截。
   */
  useEffect(() => {
    const endAt = t.endAt;
    if (endAt === null) return;
    let raf = 0;
    let last = 0;
    const loop = () => {
      const ts = Date.now();
      if (ts - last >= 100) {
        last = ts;
        setNow(ts);
      }
      if (ts >= endAt) {
        setNow(endAt);
        t.finish();
        useBoard.getState().showToast('倒计时结束');
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [t.endAt, t.finish]);

  // 暂停时把 now 对齐到当前，避免显示上一次 tick 的残值
  useEffect(() => {
    if (t.endAt === null) setNow(Date.now());
  }, [t.endAt]);

  // 外部改动（结束一轮）要反映到输入框，但不能打断正在输入的内容
  useEffect(() => {
    if (document.activeElement === inputRef.current) return;
    setDraft(String(Math.round(t.durationMs / MINUTE)));
  }, [t.durationMs]);

  if (!t.visible) return null;

  /** 返回是否真的设定成功 —— 输入非法值时不能顺手把倒计时也启动了 */
  const commitMinutes = (): boolean => {
    const n = Number(draft);
    // 空/非数字才拒绝；0 和超大值都属于「超范围」，夹进 [1,180] 比直接丢弃更符合直觉
    if (draft.trim() === '' || !Number.isFinite(n)) {
      setDraft(String(Math.round(t.durationMs / MINUTE)));
      return false;
    }
    const m = Math.max(MIN_MINUTES, Math.min(MAX_MINUTES, Math.round(n)));
    t.setMinutes(m);
    setDraft(String(m));
    return true;
  };

  // 扇形画「已过去」，所以用 1 - 剩余比例；满圆即时间到
  const arcRatio = arcProgress(1 - remainRatio);
  const full = arcRatio >= 1;
  const arc = full ? null : piePath(arcRatio, C, C, R);
  const editable = phase === 'idle';

  return (
    <Rnd
      scale={zoom}
      position={{ x: t.x, y: t.y }}
      size={{ width: t.w, height: t.h }}
      dragGrid={[GRID, GRID]}
      resizeGrid={[GRID, GRID]}
      bounds="parent"
      minWidth={MIN_W}
      minHeight={MIN_H}
      maxWidth={MAX_W}
      maxHeight={MAX_H}
      dragHandleClassName="cd-header"
      cancel=".no-drag"
      // 角手柄默认 20×20 会内侵 10px，压住「结束」按钮，收紧到 16×16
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
      style={{ zIndex: 400 }}
      onDragStop={(_e, d) => t.commitGeometry({ x: d.x, y: d.y })}
      onResizeStop={(_e, _dir, ref, _delta, position) => {
        t.commitGeometry({
          w: ref.offsetWidth,
          h: ref.offsetHeight,
          x: position.x,
          y: position.y,
        });
      }}
    >
      <div className="card cd-card" data-urgency={urgency} data-phase={phase}>
        <div className="cd-header">
          <span className="cd-badge" aria-hidden="true" />
          <span className="cd-title">倒计时</span>
          <button
            type="button"
            className="icon-btn no-drag cd-close"
            title="隐藏倒计时"
            onClick={() => t.setVisible(false)}
          >
            <X size={13} />
          </button>
        </div>

        <div className="cd-body">
          <div className="cd-pie-wrap">
            <svg viewBox="0 0 100 100" className="cd-pie" aria-hidden="true">
              <defs>
                <linearGradient id="cd-grad" x1="18%" y1="4%" x2="82%" y2="96%">
                  <stop offset="0%" style={{ stopColor: 'var(--cd-c1)' }} />
                  <stop offset="100%" style={{ stopColor: 'var(--cd-c2)' }} />
                </linearGradient>
              </defs>
              {/* 描边居中在路径上，半径收 0.5 才能让外沿正好等于 R，
                  否则扇形边缘会比底圆小半像素，中间露出一道缝 */}
              <circle cx={C} cy={C} r={R - 0.5} className="cd-pie-track" />
              {full ? (
                <circle cx={C} cy={C} r={R} className="cd-pie-fill" />
              ) : (
                arc && <path d={arc} className="cd-pie-fill" />
              )}
            </svg>
          </div>

          <div className="cd-time">{formatRemain(remain)}</div>
        </div>

        <div className="cd-foot">
          {editable ? (
            <>
              <div className="cd-setup no-drag">
                <input
                  ref={inputRef}
                  className="cd-input"
                  type="number"
                  inputMode="numeric"
                  min={MIN_MINUTES}
                  max={MAX_MINUTES}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onBlur={commitMinutes}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (commitMinutes()) t.start();
                    }
                    if (e.key === 'Escape') {
                      setDraft(String(Math.round(t.durationMs / MINUTE)));
                      e.currentTarget.blur();
                    }
                  }}
                />
                <span className="cd-unit">分钟</span>
              </div>
              <button type="button" className="cd-main no-drag" onClick={t.start}>
                开始
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="cd-main no-drag"
                onClick={running ? t.pause : t.start}
              >
                {running ? '暂停' : phase === 'paused' ? '继续' : '重来'}
              </button>
              <button
                type="button"
                className="cd-ghost no-drag"
                onClick={t.end}
                title="结束这一轮，回到可修改状态"
              >
                结束
              </button>
            </>
          )}
        </div>
      </div>
    </Rnd>
  );
}
