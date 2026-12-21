import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Terminal } from 'lucide-react';

export function ScriptLauncher() {
  const [shortcuts, setShortcuts] = useState<string[]>([]);
  useEffect(() => {
    if (!document.querySelector('meta[name="projwall-portable"]')) return;
    fetch('/api/local-shortcuts/list', { method: 'POST' })
      .then(response => response.ok ? response.json() : [])
      .then(setShortcuts).catch(() => setShortcuts([]));
  }, []);
  const launcher = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const pending = useRef(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!launcher.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!shortcuts.length) return null;
  const launch = async (title: string) => {
    const id = encodeURIComponent(title);
    if (pending.current) return;
    pending.current = true;
    setBusy(title);
    setNotice('');
    try {
      const response = await fetch('/api/local-shortcuts/open/' + id, { method: 'POST' });
      const result = await response.json() as { message: string };
      setNotice(title + ' · ' + result.message);
    } catch {
      setNotice('无法连接本机启动服务，请重新启动 ProjWall。');
    } finally {
      pending.current = false;
      setBusy(null);
    }
  };

  return (
    <div className="script-launcher" ref={launcher}>
      <button
        ref={trigger}
        type="button"
        className={`tb-btn ${open ? 'is-on' : ''}`}
        aria-expanded={open}
        aria-controls="script-launcher-menu"
        onClick={() => setOpen(value => !value)}
      >
        <Terminal size={14} />
        脚本
      </button>
      {open && (
        <div id="script-launcher-menu" className="tb-theme-menu script-launcher-menu" role="region" aria-label="脚本启动台">
            {shortcuts.map(title => (
              <button type="button" key={title} className="tb-theme-item script-shortcut" disabled={busy !== null}
                onClick={() => void launch(title)}>
                <span className="script-shortcut-icon" aria-hidden="true">
                  <Terminal size={23} />
                </span>
                <span className="script-shortcut-text">
                  <strong>{title}</strong>
                  <small>{busy === title ? '正在打开…' : '打开本机快捷方式'}</small>
                </span>
                <ArrowUpRight size={16} className="script-shortcut-arrow" aria-hidden="true" />
              </button>
            ))}
          {notice && <p className="script-launcher-notice" role="status">{notice}</p>}
        </div>
      )}
    </div>
  );
}
