export const MINUTE = 60_000;

/** 本轮默认时长：25 分钟（番茄钟） */
export const DEFAULT_DURATION = 25 * MINUTE;

/** 可设定的分钟范围 */
export const MIN_MINUTES = 1;
export const MAX_MINUTES = 180;

export type Urgency = 'calm' | 'soon' | 'urgent' | 'done';

/**
 * 四个阶段。idle 和 paused 只差一件事：剩余是否等于总时长。
 * 等于 = 还没开始（可以改时长）；小于 = 中途停下（只能继续或结束）。
 */
export type Phase = 'idle' | 'running' | 'paused' | 'done';

export function phaseOf(
  s: { endAt: number | null; remainMs: number; durationMs: number },
  remain: number
): Phase {
  if (s.endAt !== null) return remain <= 0 ? 'done' : 'running';
  if (remain <= 0) return 'done';
  if (remain >= s.durationMs) return 'idle';
  return 'paused';
}

/**
 * 剩余时间格式化。用 ceil 而不是 floor：
 * 倒计时刚开始的 25:00 应该显示 25:00，而不是立刻跳成 24:59。
 */
export function formatRemain(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function progressOf(remainMs: number, durationMs: number): number {
  if (durationMs <= 0) return 0;
  return Math.max(0, Math.min(1, remainMs / durationMs));
}

/** 紧迫度分档：只影响配色，不改变任何数值 */
export function urgencyOf(progress: number, remainMs: number): Urgency {
  if (remainMs <= 0) return 'done';
  if (progress <= 0.15) return 'urgent';
  if (progress <= 0.4) return 'soon';
  return 'calm';
}

/**
 * 扇形画的是「已经过去」的比例：从 12 点顺时针长到满圆，满圆即时间到。
 *
 * 极小值给一个下限：进度 0.1% 时扇形只有 0.2px 宽，渲染出来是一条脏线。
 * 这个方向和「剩余」不同，不必担心「满圆上突然裂一道缝」——
 * 扇形是从零长起来的，细就是「刚开始」的正常表现。
 */
const MIN_ARC = 0.004;

/** 把「已过去」的比例换算成实际要画的扇形角度 */
export function arcProgress(elapsedRatio: number): number {
  const p = Math.max(0, Math.min(1, elapsedRatio));
  if (p <= 0) return 0;
  return Math.max(p, MIN_ARC);
}

/** 实心扇形路径：从 12 点方向开始，顺时针扫过 progress 对应的角度 */
export function piePath(progress: number, cx: number, cy: number, r: number): string | null {
  const p = Math.max(0, Math.min(1, progress));
  if (p <= 0 || p >= 0.9999) return null;
  const a = p * Math.PI * 2;
  const x = cx + r * Math.sin(a);
  const y = cy - r * Math.cos(a);
  const large = a > Math.PI ? 1 : 0;
  return `M ${cx} ${cy} L ${cx} ${cy - r} A ${r} ${r} 0 ${large} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`;
}
