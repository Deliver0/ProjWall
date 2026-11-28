import { useEffect, useMemo, useState } from 'react';
import { Compass } from 'lucide-react';
import { countVisible } from '../domain/viewport';
import { useBoard } from '../store/useBoardStore';

/**
 * 漂到看不见任何项目的地方时，底部浮出一个「回到中心」的胶囊。
 *
 * 工具栏上那个按钮不够用 —— 人真的漂远之后第一反应是到处拖，不会想起来去看工具栏。
 * 这个提示是条件渲染的：一旦有项目重新进入视野就自己消失。
 */
export function HomeHint() {
  const projects = useBoard((s) => s.projects);
  const viewport = useBoard((s) => s.viewport);
  const fitView = useBoard((s) => s.fitView);

  // 视口尺寸要跟着窗口变化走，否则拉大窗口之后「看不见」的判断还是按旧尺寸算
  const [size, setSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));

  useEffect(() => {
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const visible = useMemo(
    () => countVisible(projects, viewport, size),
    [projects, viewport, size]
  );

  // 一个项目都没有时不提示 —— 空看板本来就该是空的，没什么可「回去」的
  if (projects.length === 0 || visible > 0) return null;

  return (
    <button type="button" className="home-hint" onClick={fitView} title="把所有项目拉回视野中央 (Ctrl+0)">
      <Compass size={14} />
      看不见任何项目了
      <span className="home-hint-act">回到中心</span>
    </button>
  );
}
