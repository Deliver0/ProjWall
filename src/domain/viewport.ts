import { MAX_ZOOM, MIN_ZOOM } from './constants';
import type { Project, Viewport } from './types';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Size {
  w: number;
  h: number;
}

/**
 * 「回到中心」时给内容留的呼吸空间。
 * 上边预留全宽工具栏（常规高 48px）与呼吸间距，其余三边对称留 56。
 */
export const FIT_PAD = { top: 76, right: 56, bottom: 56, left: 56 };

/** 所有项目卡的外包围盒；一个项目都没有时返回 null */
export function contentBounds(projects: Project[]): Box | null {
  if (!projects.length) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of projects) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x + p.w > maxX) maxX = p.x + p.w;
    if (p.y + p.h > maxY) maxY = p.y + p.h;
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

/**
 * 把整块内容摆到视口中央，必要时缩小。
 *
 * 只缩不放：内容本来就装得下时保持 100%，否则一张卡会被放大到糊脸。
 * 下限仍是 MIN_ZOOM —— 项目铺得再散也得让它能一眼看全，哪怕字会很小。
 */
export function fitViewport(bounds: Box | null, size: Size): Viewport {
  const availW = Math.max(1, size.w - FIT_PAD.left - FIT_PAD.right);
  const availH = Math.max(1, size.h - FIT_PAD.top - FIT_PAD.bottom);

  // 空看板：回到初始位置，别把原点甩到 padding 那个角落去
  if (!bounds) return { x: 40, y: 20, zoom: 1 };

  const bw = Math.max(1, bounds.w);
  const bh = Math.max(1, bounds.h);
  const raw = Math.min(availW / bw, availH / bh);
  const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.min(raw, 1)));

  return {
    zoom,
    x: FIT_PAD.left + (availW - bw * zoom) / 2 - bounds.x * zoom,
    y: FIT_PAD.top + (availH - bh * zoom) / 2 - bounds.y * zoom,
  };
}

/** 视口里能看见几个项目 —— 用来判断「是不是已经漂到看不见内容的地方了」 */
export function countVisible(projects: Project[], viewport: Viewport, size: Size): number {
  const z = viewport.zoom;
  let n = 0;
  for (const p of projects) {
    const x = p.x * z + viewport.x;
    const y = p.y * z + viewport.y;
    const w = p.w * z;
    const h = p.h * z;
    // 只擦到一条边不算「看得见」：至少要有 8px 的重叠，
    // 否则卡片只剩一条缝露在边上时也会以为一切正常
    if (x + w > 8 && x < size.w - 8 && y + h > 8 && y < size.h - 8) n++;
  }
  return n;
}
