// Standalone Windows distribution: built-in Node only, no npm/Vite required.
import { handleShortcut } from './shortcuts.mjs';
import { createServer } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { randomBytes, createHash } from 'node:crypto';

const root = path.dirname(fileURLToPath(import.meta.url));
const web = path.join(root, 'web');
const port = Number(process.env.PROJWALL_SHARE_PORT || 4187);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Invalid port');
const identity = createHash('sha256').update(root).digest('hex');
const stateFile = path.join(root, `.server-${port}.json`);
const base = `http://127.0.0.1:${port}`;
const health = async () => {
  try { const r = await fetch(base + '/__health', { signal: AbortSignal.timeout(1000) });
    return r.ok ? await r.json() : null;
  } catch { return null; }
};
const open = () => {
  if (process.env.PROJWALL_NO_OPEN === '1') return;
  spawn('cmd.exe', ['/c', 'start', '', base + '/'], { detached: true, windowsHide: true, stdio: 'ignore' }).unref();
};

if (process.argv.includes('--serve')) {
  const token = randomBytes(24).toString('hex');
  const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
  const server = createServer((req, res) => {
    let pathname;
    try { pathname = decodeURIComponent(new URL(req.url, base).pathname); }
    catch { res.writeHead(400).end(); return; }
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Frame-Options', 'DENY');
    if (req.url.startsWith('/api/local-shortcuts/')) return handleShortcut(req, res, base);
    if (pathname === '/__health') {
      res.writeHead(200, { 'Content-Type': mime['.json'] }).end(JSON.stringify({ app: 'ProjWall-Portable', identity })); return;
    }
    if (pathname === '/__stop') {
      if (req.method !== 'POST' || req.headers['x-projwall-token'] !== token) { res.writeHead(403).end(); return; }
      res.writeHead(200).end('Stopped');
      server.close(() => { try { fs.unlinkSync(stateFile); } catch {} process.exit(0); });
      return;
    }
    if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405).end(); return; }
    const target = path.resolve(web, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!target.startsWith(web + path.sep) || pathname.includes('\0')) { res.writeHead(403).end(); return; }
    try {
      if (!fs.statSync(target).isFile()) throw new Error();
      res.writeHead(200, { 'Content-Type': mime[path.extname(target)] || 'application/octet-stream' });
      if (req.method === 'HEAD') res.end(); else fs.createReadStream(target).pipe(res);
    } catch { res.writeHead(404).end(); }
  });
  server.on('error', e => { console.error(e.message); process.exit(1); });
  server.listen(port, '127.0.0.1', () => fs.writeFileSync(stateFile, JSON.stringify({ token, identity, pid: process.pid })));
} else if (process.argv.includes('--stop')) {
  const status = await health();
  if (!status || status.identity !== identity) { console.log('This copy is not running.'); process.exit(0); }
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  const r = await fetch(base + '/__stop', { method: 'POST', headers: { 'x-projwall-token': state.token } });
  if (!r.ok) throw new Error('Could not stop this copy.');
  console.log('ProjWall stopped.');
} else {
  const running = await health();
  if (running?.identity === identity) { open(); process.exit(0); }
  const log = fs.openSync(path.join(root, 'launcher.log'), 'a');
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url), '--serve'], {
    cwd: root, detached: true, windowsHide: true, stdio: ['ignore', log, log],
  });
  fs.closeSync(log); child.unref();
  let failure;
  child.on('error', e => { failure = e; });
  child.on('exit', code => { failure = new Error(`Server exited (${code}); port ${port} may already be in use. See launcher.log.`); });
  const deadline = Date.now() + 12000;
  let ready = false;
  while (!failure && Date.now() < deadline) {
    if ((await health())?.identity === identity) { ready = true; break; }
    await new Promise(r => setTimeout(r, 150));
  }
  if (!ready) { child.kill(); throw failure || new Error('Startup timed out. See launcher.log.'); }
  console.log(`ProjWall ready: ${base}/`); open();
}
