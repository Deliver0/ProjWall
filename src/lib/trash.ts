/** 判断某个屏幕坐标是否落在垃圾箱上 */
export function pointInTrash(clientX: number, clientY: number): boolean {
  const el = document.getElementById('trash-zone');
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom;
}

/** 从鼠标/触摸事件里取屏幕坐标，兼容 react-rnd 传进来的原生事件 */
export function pointOf(e: unknown): { x: number; y: number } | null {
  const ev = e as {
    clientX?: number;
    clientY?: number;
    touches?: ArrayLike<{ clientX: number; clientY: number }>;
    changedTouches?: ArrayLike<{ clientX: number; clientY: number }>;
  };
  if (!ev) return null;
  if (typeof ev.clientX === 'number' && typeof ev.clientY === 'number') {
    return { x: ev.clientX, y: ev.clientY };
  }
  const t = ev.touches?.[0] ?? ev.changedTouches?.[0];
  if (t) return { x: t.clientX, y: t.clientY };
  return null;
}
