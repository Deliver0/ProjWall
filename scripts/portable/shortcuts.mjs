import { readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';

const folder = join(homedir(), '.projwall', 'shortcuts');
const prefix = '/api/local-shortcuts/';

export function handleShortcut(req, res, base) {
  const reply = (status, data) => res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(data));
  if (req.method !== 'POST' || req.headers.origin !== base || req.headers.host !== new URL(base).host ||
      req.socket.remoteAddress !== '127.0.0.1' || process.platform !== 'win32') return reply(403, {});
  // Match the exact URL against local entries. Never interpret request data as a path or command.
  let files;
  try {
    files = readdirSync(folder, { withFileTypes: true })
      .filter(file => file.isFile() && /\.lnk$/i.test(file.name)).map(file => file.name);
  } catch { files = []; }
  if (req.url === prefix + 'list') return reply(200, files.map(name => name.slice(0, -4)));
  const file = files.find(name => req.url === prefix + 'open/' + encodeURIComponent(name.slice(0, -4)));
  if (!file) return reply(404, { message: '快捷方式不存在，请刷新页面。' });
  const shell = join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  execFile(shell, ['-NoProfile', '-NonInteractive', '-Command',
    "$ErrorActionPreference = 'Stop'; Start-Process -FilePath $env:PROJWALL_SHORTCUT"],
    { windowsHide: true, env: { ...process.env, PROJWALL_SHORTCUT: join(folder, file) } },
    error => reply(error ? 500 : 200, { message: error ? '无法打开快捷方式。' : '已交给 Windows 打开。' }));
}
