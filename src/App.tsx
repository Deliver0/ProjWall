import { useLayoutEffect } from 'react';
import { useBoard } from './store/useBoardStore';
import { ArchivePanel } from './components/ArchivePanel';
import { CalendarPanel } from './components/CalendarPanel';
import { Canvas } from './components/Canvas';
import { FlowPanel } from './components/FlowPanel';
import { HomeHint } from './components/HomeHint';
import { Toast } from './components/Toast';
import { Toolbar } from './components/Toolbar';
import { TrashZone } from './components/TrashZone';
import { useHotkeys } from './interact/useHotkeys';

export default function App() {
  const theme = useBoard((s) => s.settings.theme);
  const focusMode = useBoard((s) => s.settings.focusMode);

  // 主题是全局 CSS 变量开关，挂在 <html> 上。layout effect 保证首帧就是正确主题，
  // 不会先闪一下默认纸面再跳到用户上次选的那一套。
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useLayoutEffect(() => {
    document.documentElement.dataset.focusMode = String(focusMode);
  }, [focusMode]);

  useHotkeys();

  return (
    <>
      <Canvas />
      <Toolbar />
      <TrashZone />
      <HomeHint />
      <ArchivePanel />
      <CalendarPanel />
      <FlowPanel />
      <Toast />
    </>
  );
}
