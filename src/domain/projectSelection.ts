import { CANVAS_H, CANVAS_W, GRID } from './constants';
import type { Project } from './types';

/** 整组共用同一位移，在最靠近边界的卡片处停止，保持相对位置。 */
export function groupMoveDelta(projects: Project[], dx: number, dy: number) {
  if (!projects.length) return { x: 0, y: 0 };
  const minX = Math.min(...projects.map(p => p.x));
  const minY = Math.min(...projects.map(p => p.y));
  const maxX = Math.max(...projects.map(p => p.x + p.w));
  const maxY = Math.max(...projects.map(p => p.y + (p.collapsed ? 40 : p.h)));
  const snap = (delta: number, min: number, max: number) =>
    Math.min(Math.max(0, Math.floor(max / GRID) * GRID),
      Math.max(Math.min(0, Math.ceil(min / GRID) * GRID), Math.round(delta / GRID) * GRID));
  return { x: snap(dx, -minX, CANVAS_W - maxX), y: snap(dy, -minY, CANVAS_H - maxY) };
}
