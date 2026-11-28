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
