/** 主题 id 与 Settings.theme 共用，导入导出时按 id 还原 */
export const THEME_IDS = ['ink', 'blush', 'glass', 'soft', 'pixel', 'pixel-dark'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export interface ThemeMeta {
  id: ThemeId;
  /** 中文显示名 */
  name: string;
  /** 工具栏色点用的代表色 */
  swatch: string;
  /** 菜单中显示的材质说明 */
  font: string;
}

export const THEMES: ThemeMeta[] = [
  { id: 'ink', name: '墨白图形', swatch: '#34382F', font: '直角 · 墨色标题' },
  { id: 'blush', name: '霞粉柔和', swatch: '#AD5576', font: '浅粉 · 柔和圆角' },
  { id: 'glass', name: '暮色玻璃', swatch: '#677F92', font: '半透明 · 毛玻璃' },
  { id: 'soft', name: '雾瓷拟态', swatch: '#88A4B3', font: '凸起 · 凹槽' },
  { id: 'pixel', name: '像素 · 浅', swatch: '#52657A', font: '淡灰白 · 硬边投影' },
  { id: 'pixel-dark', name: '像素 · 深', swatch: '#283444', font: '暗石板 · 硬边投影' },
];

export function isThemeId(v: unknown): v is ThemeId {
  return typeof v === 'string' && (THEME_IDS as readonly string[]).includes(v);
}

/** 保留旧备份可读性；停用的主题迁移外观，不触碰项目与任务数据。 */
export function normalizeTheme(v: unknown): ThemeId {
  if (isThemeId(v)) return v;
  if (v === 'wayfind') return 'blush';
  return 'ink';
}
