import { useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
  Check,
  Download,
  Focus,
  LocateFixed,
  Palette,
  Plus,
  Redo2,
  Timer,
  Upload,
  Undo2,
} from 'lucide-react';
import { THEMES } from '../domain/themes';
import { useBoard } from '../store/useBoardStore';
import { useTimer } from '../store/useTimerStore';
import { saveNow } from '../lib/boardFile';
import { savedFileName, supported } from '../lib/saveFile';
import type { BoardSnapshot } from '../domain/types';
import { SCHEMA_VERSION } from '../domain/constants';
import { ScriptLauncher } from './ScriptLauncher';

export function Toolbar() {
  const viewport = useBoard((s) => s.viewport);
  const projects = useBoard((s) => s.projects);
  const archives = useBoard((s) => s.archives);
  const focusMode = useBoard((s) => s.settings.focusMode);
  const createProject = useBoard((s) => s.createProject);
  const toggleFocusMode = useBoard((s) => s.toggleFocusMode);
  const undo = useBoard((s) => s.undo);
  const redo = useBoard((s) => s.redo);
  const importSnapshot = useBoard((s) => s.importSnapshot);
  const fitView = useBoard((s) => s.fitView);
  const openArchive = useBoard((s) => s.openArchive);
  const calendarOpen = useBoard((s) => s.ui.calendarOpen);
  const openCalendar = useBoard((s) => s.openCalendar);
  const theme = useBoard((s) => s.settings.theme);
  const setTheme = useBoard((s) => s.setTheme);
  const timerVisible = useTimer((s) => s.visible);
  const toggleTimer = useTimer((s) => s.toggleVisible);
  const fileRef = useRef<HTMLInputElement>(null);
  const themeRef = useRef<HTMLDivElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [themeOpen, setThemeOpen] = useState(false);
  const currentTheme = THEMES.find((t) => t.id === theme) ?? THEMES[0];

  useEffect(() => {
    void savedFileName().then(setFileName);
  }, []);

  // capture 阶段监听：工具栏自己 stopPropagation 了 pointerdown，冒泡阶段收不到外部点击
  useEffect(() => {
    if (!themeOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!themeRef.current?.contains(e.target as Node)) setThemeOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setThemeOpen(false);
    };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [themeOpen]);

  const saveTitle = supported()
    ? fileName
      ? `保存备份到「${fileName}」（Shift+点击 = 另存为）`
      : '保存备份（首次选择位置，之后直接覆盖）'
    : '保存备份（浏览器不支持直接写文件，会下载）';

  const activeTotal = projects.reduce(
    (n, p) => n + p.tasks.filter((t) => t.active).length,
    0
  );

  const addAtCenter = () => {
    const x = (window.innerWidth / 2 - viewport.x) / viewport.zoom;
    const y = (window.innerHeight / 2 - viewport.y) / viewport.zoom;
    createProject({ x, y });
  };

  const onImport = async (file: File) => {
    try {
      const text = await file.text();
      const data = JSON.parse(text) as BoardSnapshot;
      importSnapshot({ ...data, schemaVersion: SCHEMA_VERSION });
    } catch {
      useBoard.getState().showToast('导入失败：文件格式不对');
    }
  };

  return (
    <div className="toolbar" onPointerDown={(e) => e.stopPropagation()}>
      <span className="tb-brand">ProjWall</span>
      <span className="tb-sep" />
      <button className="tb-btn is-primary" onClick={addAtCenter}>
        <Plus size={13} />
        新建项目
      </button>
      <button
        className={`tb-btn ${focusMode ? 'is-on' : ''}`}
        onClick={toggleFocusMode}
        title="聚焦模式 (Ctrl+Shift+F)"
      >
        <Focus size={13} />
        聚焦
      </button>
      <button
        className={`tb-btn ${timerVisible ? 'is-on' : ''}`}
        onClick={toggleTimer}
        title={timerVisible ? '隐藏倒计时' : '显示倒计时'}
      >
        <Timer size={13} />
        倒计时
      </button>
      <button
        className={`tb-btn ${calendarOpen ? 'is-on' : ''}`}
        onClick={() => openCalendar(!calendarOpen)}
        title="日历备注"
      >
        <CalendarDays size={13} />
        日历
      </button>
      <ScriptLauncher />
      <span className="tb-sep" />
      <button className="tb-btn" onClick={undo} title="撤销 (Ctrl+Z)">
        <Undo2 size={13} />
      </button>
      <button className="tb-btn" onClick={redo} title="重做 (Ctrl+Shift+Z)">
        <Redo2 size={13} />
      </button>
      <span className="tb-sep" />
      <span className="tb-meta">{Math.round(viewport.zoom * 100)}%</span>
      <button
        className="tb-btn"
        onClick={fitView}
        title="回到全部项目的居中视图 (Ctrl+0)"
      >
        <LocateFixed size={13} />
        回到中心
      </button>
      <div className="tb-theme" ref={themeRef}>
        <button
          className={`tb-btn tb-theme-btn ${themeOpen ? 'is-on' : ''}`}
          onClick={() => setThemeOpen((v) => !v)}
          title="切换主题：材质、配色与组件风格"
          aria-expanded={themeOpen}
        >
          <Palette size={13} />
          <span className="tb-theme-swatch" style={{ background: currentTheme.swatch }} />
          {currentTheme.name}
        </button>
        {themeOpen && (
          <div className="tb-theme-menu">
            <div className="tb-theme-head">主题 · 材质与风格</div>
            {THEMES.map((t) => (
              <button
                key={t.id}
                data-theme-id={t.id}
                className={`tb-theme-item ${t.id === theme ? 'is-selected' : ''}`}
                onClick={() => {
                  setTheme(t.id);
                  setThemeOpen(false);
                }}
              >
                <span className="tb-theme-dot" style={{ background: t.swatch }} />
                <span className="tb-theme-name">{t.name}</span>
                <span className="tb-theme-font">{t.font}</span>
                {t.id === theme && <Check size={12} />}
              </button>
            ))}
          </div>
        )}
      </div>
      {activeTotal > 0 && <span className="tb-meta" style={{ color: 'var(--toolbar-accent)' }}>● {activeTotal} 推进中</span>}
      <button className="tb-btn" onClick={() => openArchive(true)} title="归档池">
        归档 {archives.length}
      </button>
      <span className="tb-sep" />
      <button
        className="tb-btn"
        title={saveTitle}
        onClick={(e) => {
          void saveNow({ asNew: e.shiftKey }).then((r) => {
            if (r.status === 'saved') setFileName(r.fileName ?? null);
          });
        }}
      >
        <Download size={13} />
        保存
      </button>
      <button className="tb-btn" title="导入备份" onClick={() => fileRef.current?.click()}>
        <Upload size={13} />
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="application/json"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onImport(f);
          e.target.value = '';
        }}
      />
    </div>
  );
}
