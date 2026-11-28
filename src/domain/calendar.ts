/**
 * 日历用到的纯日期计算。
 *
 * 全部走本地时区。绝不能用 `toISOString()` 取日期串 —— 那是 UTC，
 * 东八区晚上 8 点之后会串到前一天，「今天」的高亮和备注就全错位了。
 */

export const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'] as const;

const pad = (n: number) => String(n).padStart(2, '0');

/** 本地时区的 YYYY-MM-DD */
export function dateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** 某年某月的键前缀，用来筛出「本月」的备注 */
export function monthPrefix(year: number, month: number): string {
  return `${year}-${pad(month + 1)}`;
}

export interface DayCell {
  day: number;
  key: string;
  /** 0 = 周一 … 6 = 周日 */
  weekday: number;
}

export interface MonthGrid {
  year: number;
  /** 0-11 */
  month: number;
  /** 月初前面要空几格（以周一为一周起点） */
  lead: number;
  days: DayCell[];
}

export function monthGrid(year: number, month: number): MonthGrid {
  const first = new Date(year, month, 1);
  // getDay() 是 0=周日，换成 0=周一
  const lead = (first.getDay() + 6) % 7;
  const total = new Date(year, month + 1, 0).getDate();
  const days: DayCell[] = [];
  for (let i = 1; i <= total; i++) {
    const d = new Date(year, month, i);
    days.push({ day: i, key: dateKey(d), weekday: (d.getDay() + 6) % 7 });
  }
  return { year, month, lead, days };
}

export function shiftMonth(year: number, month: number, delta: number) {
  const d = new Date(year, month + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

export function todayKey(): string {
  return dateKey(new Date());
}
