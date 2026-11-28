import { create } from 'zustand';
import {
  DEFAULT_DURATION,
  MAX_MINUTES,
  MIN_MINUTES,
  MINUTE,
} from '../domain/timer';

const KEY = 'projwall.timer.v1';

export interface TimerGeometry {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface TimerState extends TimerGeometry {
  visible: boolean;
  /** 本轮总时长，扇形按它算比例。只在 idle 阶段允许修改 */
  durationMs: number;
  /** 运行中：结束时间戳。用时间戳而不是每秒自减，避免 setInterval 漂移和后台节流 */
  endAt: number | null;
  /** 暂停/未开始时的剩余毫秒 */
  remainMs: number;

  toggleVisible: () => void;
  setVisible: (v: boolean) => void;
  commitGeometry: (patch: Partial<TimerGeometry>) => void;

  /** 设定总时长（分钟）。运行/暂停中会被忽略 —— 要改必须先「结束」这一轮 */
  setMinutes: (minutes: number) => void;
  /** 开始或继续。done 状态下等于重来一轮 */
  start: () => void;
  pause: () => void;
  /** 终止当前这一轮，回到可编辑的 idle 状态 */
  end: () => void;
  /** 归零（自然走完时由组件调用） */
  finish: () => void;
}

const FALLBACK = {
  visible: false,
  x: 928,
  y: 104,
  w: 208,
  h: 280,
  durationMs: DEFAULT_DURATION,
  endAt: null as number | null,
  remainMs: DEFAULT_DURATION,
};

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return FALLBACK;
    const d = JSON.parse(raw);
    return {
      visible: !!d?.visible,
      x: Number.isFinite(d?.x) ? d.x : FALLBACK.x,
      y: Number.isFinite(d?.y) ? d.y : FALLBACK.y,
      // 卡片可以拖边改尺寸，读回存档值；超出合理范围的（旧版本写死的小尺寸）用默认值
      w: Number.isFinite(d?.w) ? Math.max(208, Math.min(520, d.w)) : FALLBACK.w,
      h: Number.isFinite(d?.h) ? Math.max(240, Math.min(760, d.h)) : FALLBACK.h,
      durationMs: d?.durationMs > 0 ? d.durationMs : DEFAULT_DURATION,
      endAt: typeof d?.endAt === 'number' ? d.endAt : null,
      remainMs: Number.isFinite(d?.remainMs) ? d.remainMs : DEFAULT_DURATION,
    };
  } catch {
    return FALLBACK;
  }
}

export const useTimer = create<TimerState>((set, get) => ({
  ...load(),

  toggleVisible: () => set((s) => ({ visible: !s.visible })),
  setVisible: (visible) => set({ visible }),

  commitGeometry: (patch) => set(patch),

  setMinutes: (minutes) => {
    // 已经开始的一轮不允许改时长：要改必须先点「结束」。
    // 这条规则放在 store 里而不是只靠 UI 隐藏输入框，避免任何路径绕过。
    if (get().endAt !== null) return;
    const m = Math.max(MIN_MINUTES, Math.min(MAX_MINUTES, Math.round(minutes)));
    const ms = m * MINUTE;
    set({ durationMs: ms, remainMs: ms });
  },

  start: () => {
    const { endAt, remainMs, durationMs } = get();
    if (endAt !== null) return;
    // paused 用剩余量继续；idle / done 都从整轮开始
    const next = remainMs > 0 && remainMs < durationMs ? remainMs : durationMs;
    set({ endAt: Date.now() + next, remainMs: next });
  },

  pause: () => {
    const { endAt } = get();
    if (endAt === null) return;
    set({ endAt: null, remainMs: Math.max(0, endAt - Date.now()) });
  },

  end: () => set((s) => ({ endAt: null, remainMs: s.durationMs })),

  finish: () => set({ endAt: null, remainMs: 0 }),
}));

// 持久化：状态变更很少（tick 在组件内，不进 store），所以直接订阅写盘
useTimer.subscribe((s) => {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        visible: s.visible,
        x: s.x,
        y: s.y,
        w: s.w,
        h: s.h,
        durationMs: s.durationMs,
        endAt: s.endAt,
        remainMs: s.remainMs,
      })
    );
  } catch {
    /* 存不进去不影响使用 */
  }
});

/** 当前剩余毫秒（运行中按时间戳算，否则用固化的剩余量） */
export function remainOf(s: Pick<TimerState, 'endAt' | 'remainMs'>, now: number) {
  return s.endAt ? Math.max(0, s.endAt - now) : Math.max(0, s.remainMs);
}
