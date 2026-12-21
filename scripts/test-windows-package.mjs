// Run with a fresh extracted portable directory. Modify only disposable copies.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:net';

const source = process.argv[2];
assert.ok(source && fs.existsSync(path.join(source, '启动项目墙.bat')), 'Expected extracted Windows package');
const temp = fs.mkdtempSync(path.resolve('releases', 'portable-test '));
const a = path.join(temp, '项目墙 A'), b = path.join(temp, 'B');
const reservation = createServer();
await new Promise(resolve => reservation.listen(0, '127.0.0.1', resolve));
const port = String(reservation.address().port);
await new Promise(resolve => reservation.close(resolve));
function run(cwd, action, expected, message) {
  assert.ok(fs.existsSync(cwd), cwd);
  const result = spawnSync(path.join(process.env.SystemRoot, 'System32', 'cmd.exe'), ['/d', '/c', `${action}项目墙.bat`], {
    cwd, encoding: 'utf8', timeout: 20000, windowsHide: true,
    env: { ...process.env, PROJWALL_NO_OPEN: '1', PROJWALL_SHARE_PORT: port },
  });
  if (result.error) throw result.error;
  if (!fs.existsSync(path.join(cwd, 'launcher.log'))) throw Error(result.stderr + result.stdout);
  const log = fs.readFileSync(path.join(cwd, 'launcher.log'), 'utf8');
  assert.equal(result.status, expected, [result.error, result.stdout, result.stderr, log].join('\n'));
  assert.match(log.slice(log.lastIndexOf('] ProjWall ')), message);
  console.log(action, message, 'OK');
}
try {
  for (const dir of [a, b]) {
    fs.mkdirSync(dir);
    for (const file of fs.readdirSync(source, { recursive: true })) {
      const dest = path.join(dir, file);
      if (fs.statSync(path.join(source, file)).isDirectory()) fs.mkdirSync(dest, { recursive: true });
      else fs.copyFileSync(path.join(source, file), dest);
    }
  }
  try {
    run(a, '启动', 0, /ProjWall ready/);
    run(a, '启动', 0, /ProjWall ready/);
    run(b, '启动', 1, /EADDRINUSE|EACCES/);
    fs.unlinkSync(path.join(b, 'web/index.html'));
    run(b, '启动', 1, /web\/index.html/);
    fs.unlinkSync(path.join(b, 'runtime/node.exe'));
    run(b, '启动', 1, /Missing runtime/);
  } finally {
    if (fs.existsSync(path.join(a, '.server-' + port + '.json'))) run(a, '停止', 0, /ProjWall stopped/);
  }
} finally {
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5 });
}
