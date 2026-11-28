export const GRID = 8;
export const MIN_W = 240;
/**
 * 卡片最小高度。120 = 标题栏 40 + 进度条 2 + 一条任务 36 + 底部工具条 32 + 边框 2，
 * 再低就装不下一条任务了。比这个更矮的话「贴合高度」在一两条任务的卡片上会被卡住，
 * 反而做不到「恰好装下」。
 */
export const MIN_H = 120;
export const MAX_W = 1200;
export const MAX_H = 900;
export const HEADER_H = 40;
export const INDENT = 18;
export const MAX_DEPTH = 6;
export const CANVAS_W = 12000;
export const CANVAS_H = 8000;
export const MIN_ZOOM = 0.4;
export const MAX_ZOOM = 2;

export const CARD_COLORS = [
  { name: '蓝', value: '#378ADD' },
  { name: '青', value: '#1D9E75' },
  { name: '绿', value: '#639922' },
  { name: '琥珀', value: '#EF9F27' },
  { name: '珊瑚', value: '#D85A30' },
  { name: '紫', value: '#7F77DD' },
] as const;

export const STORAGE_KEY = 'projwall.board.v1';
export const BACKUP_KEY = 'projwall.board.backup';
export const SCHEMA_VERSION = 1;
