// Standalone Windows distribution: built-in Node only, no npm/Vite required.

import { createServer } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { randomBytes, createHash } from 'node:crypto';

const root = path.dirname(fileURLToPath(import.meta.url));
const web = path.join(root, 'web');
const port = Number(process.env.PROJWALL_SHARE_PORT || 4187);

const identity = createHash('sha256').update(root).digest('hex');
const stateFile = path.join(root, `.server-${port}.json`);
const base = `http://127.0.0.1:${port}`;
const health = async () => {
  if (!fs.existsSync(stateFile)) return null;
  try { const r = await fetch(base + '/__health', { redirect: 'error', signal: AbortSignal.timeout(1200) });
    return r.ok ? await r.json() : null;
  } catch (error) { log(`Health: ${error.cause?.code || error.message}`); return null; }
};
const logFile = path.join(root, 'launcher.log');
function log(message) {
  const line = new Date().toISOString() + ' ' + message;
  console.log(line);
  try { fs.appendFileSync(logFile, line + '\r\n'); }
  catch { console.error('无法写入 launcher.log，请将整个安装包解压到有写入权限的本地文件夹。'); }
}
function open() {
  log('ProjWall ready: ' + base + '/  浏览器未打开时请手动访问此地址。');
  if (process.env.PROJWALL_NO_OPEN === '1') return;
  const browser = spawn(path.join(process.env.SystemRoot, 'System32', 'cmd.exe'), ['/d', '/c', 'start', '', base + '/'], { windowsHide: true, stdio: 'ignore' });
  browser.on('error', error => log('Browser: ' + error.message));
  browser.on('exit', code => { if (code) log('Browser exit: ' + code); });
}
function startServer() {
  // The child confirms listen + state file creation directly, without HTTP polling.
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), '--serve'], {
      cwd: root, detached: true, windowsHide: true, stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
    });
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error('启动超过 12 秒，后台进程未就绪。请检查文件是否完整、运行权限及系统安全通知。'));
    }, 12000);
    child.once('error', error => { clearTimeout(timer); reject(error); });
    child.once('exit', (code, signal) => {
      clearTimeout(timer);
      reject(new Error('后台进程提前退出 (' + (signal || code) + ')，请查看 launcher.log。'));
    });
    child.once('message', message => {
      clearTimeout(timer);
      if (child.connected) child.disconnect();
      child.unref();
      if (message.ready) resolve(); else reject(new Error(message.error));
    });
  });
}

async function main() {
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Invalid port: ' + port);
  if (process.argv.includes('--serve')) {
    process.on('uncaughtExceptionMonitor', error => log('Server error: ' + error.message));
    const { handleShortcut } = await import('./shortcuts.mjs');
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
    server.on('error', error => {
      const hint = error.code === 'EADDRINUSE' ? '端口 ' + port + ' 已被占用，请先从旧版目录停止项目墙，或检查端口占用。'
        : error.code === 'EACCES' ? '系统拒绝使用端口 ' + port + '，请检查本机端口限制。' : '';
      const detail = error.message + ' ' + hint;
      if (process.connected) process.send({ error: detail });
      else log('ERROR: ' + detail);
      process.exitCode = 1;
    });
    server.listen(port, '127.0.0.1', () => {
      try { fs.writeFileSync(stateFile, JSON.stringify({ token, identity, pid: process.pid })); }
      catch (error) {
        server.close();
        const detail = error.message + ' 无法保存运行状态，请解压到可写目录。';
        if (process.connected) process.send({ error: detail }); else log('ERROR: ' + detail);
        process.exitCode = 1;
        return;
      }
      if (process.connected) process.send({ ready: true });
    });
    return;
  }
  const stopping = process.argv.includes('--stop');
  log((stopping ? 'Stop' : 'Start') + ' ProjWall ' + base + ' ' + process.version + ' ' + process.arch);
  const running = await health();
  if (stopping) {
    if (running?.identity !== identity) {
      if (fs.existsSync(stateFile)) throw new Error('无法确认本目录的服务状态，未停止其他进程。');
      return log('This copy is not running.');
    }
    const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    const r = await fetch(base + '/__stop', { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(3000), headers: { 'x-projwall-token': state.token } });
    if (!r.ok) throw new Error('Could not stop this copy: HTTP ' + r.status);
    return log('ProjWall stopped.');
  }
  for (const file of ['shortcuts.mjs', 'web/index.html', 'web/assets']) {
    if (!fs.existsSync(path.join(root, file))) throw new Error('缺少 ' + file + '，请完整解压 Windows x64 压缩包后再启动。');
  }
  if (running?.identity !== identity) await startServer();
  open();
}

main().catch(error => {
  const detail = error.message + (error.cause?.code ? ' ' + error.cause.code : '');
  if (process.connected) process.send({ error: detail });
  else log('ERROR: ' + detail);
  process.exitCode = 1;
});
