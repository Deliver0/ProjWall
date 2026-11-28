import { useLayoutEffect, useRef } from 'react';

/** 由浏览器实际排版测量，不受 SVG 平移/缩放影响，也支持中文和长英文。 */
export function FlowNodeContent({ nodeKey, text, subtitle, badge, color, hidden, onHeight }: {
  nodeKey: string; text: string; subtitle: string; badge: string; color: string;
  hidden: boolean; onHeight: (key: string, height: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let alive = true;
    const measure = () => { if (alive) onHeight(nodeKey, Math.ceil(el.scrollHeight) + 34); };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    void document.fonts.ready.then(measure);
    return () => { alive = false; observer.disconnect(); };
  }, [nodeKey, text, subtitle, badge, onHeight]);
  return (
    <div ref={ref} className="flow-node-content" style={{ visibility: hidden ? 'hidden' : undefined }}>
      <div className="flow-node-title"><span style={{ color }}>{badge} </span>{text}</div>
      {subtitle && <div className="flow-node-subtitle">{subtitle}</div>}
    </div>
  );
}
