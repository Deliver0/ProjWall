import type { ID, Project } from './types';
import { CANVAS_H, CANVAS_W, GRID } from './constants';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const overlaps = (a: Rect, b: Rect, gap: number) =>
  a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;

/** 从原点向外扫描，找第一个不与现有卡片重叠的位置（对齐网格） */
export function findFreeSlot(projects: Project[], w: number, h: number, gap = 16): { x: number; y: number } {
  const step = GRID * 3;
  const rects: Rect[] = projects.map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h }));
  let scanned = 0;
  for (let y = 0; y + h <= CANVAS_H; y += step) {
    for (let x = 0; x + w <= CANVAS_W; x += step) {
      scanned += 1;
      if (scanned > 200000) return { x: GRID * 3, y: GRID * 3 };
      const cand = { x, y, w, h };
      if (!rects.some((r) => overlaps(cand, r, gap))) return { x, y };
    }
  }
  return { x: GRID * 3, y: GRID * 3 };
}

/** 在可见范围内找最近的空位。只需检查目标行和项目上下边缘，行内按从左到右的空隙定位。 */
export function projectSlot(projects: Rect[], target: Rect, bounds: Rect, gap = 16): { x: number; y: number } | null {
  const { w, h } = target;
  const ceil = (v: number) => Math.ceil(v / GRID) * GRID;
  const floor = (v: number) => Math.floor(v / GRID) * GRID;
  const left = Math.max(0, ceil(bounds.x));
  const top = Math.max(0, ceil(bounds.y));
  const right = floor(Math.min(CANVAS_W, bounds.x + bounds.w) - w);
  const bottom = floor(Math.min(CANVAS_H, bounds.y + bounds.h) - h);
  if (left > right || top > bottom) return null;
  const x0 = Math.max(left, Math.min(right, clampGrid(target.x)));
  const y0 = Math.max(top, Math.min(bottom, clampGrid(target.y)));
  const rows = new Set([y0]);
  const cards = projects.filter(p => p.x < right + w + gap && p.x + p.w + gap > left &&
    p.y < bottom + h + gap && p.y + p.h + gap > top).sort((a,b) => a.x - b.x);
  for (const p of cards) {
    rows.add(ceil(p.y + p.h + gap));
    rows.add(floor(p.y - gap - h));
  }
  let best: { x: number; y: number } | null = null;
  let distance = Infinity;
  for (const y of rows) {
    if (y < top || y > bottom) continue;
    let start = left;
    function consider(end: number) {
      if (start > end) return;
      const x = Math.max(start, Math.min(x0, end));
      // 以卡片宽高为单位比较距离，距离相同时优先往右排。
      const d = ((x-x0)/(w+gap)) ** 2 + ((y-y0)/(h+gap)) ** 2;
      if (d < distance || (d === distance && best && x > best.x)) {
        distance = d;
        best = { x, y };
      }
    }
    for (const p of cards) {
      if (p.y >= y + h + gap || p.y + p.h + gap <= y) continue;
      consider(floor(p.x - gap - w));
      start = Math.max(start, ceil(p.x + p.w + gap));
      if (start > right) break;
    }
    consider(right);
    if (distance === 0) break;
  }
  return best;
}

export function nextZ(projects: Project[]): number {
  return projects.reduce((max, p) => Math.max(max, p.z), 0) + 1;
}

export function clampGrid(v: number): number {
  return Math.round(v / GRID) * GRID;
}

export function clampToCanvas(v: number, size: number, limit: number): number {
  return Math.max(0, Math.min(v, limit - size));
}

export type { ID };
