import { expect, test, vi } from 'vitest';
import { execFile } from 'node:child_process';
import { handleShortcut } from './shortcuts.mjs';

vi.mock('node:child_process', () => ({ execFile: vi.fn() }));
vi.mock('node:fs', () => ({ readdirSync: () => ['My Tool.lnk', 'notes.txt'].map(name => ({ name, isFile: () => true })) }));

const host = '127.0.0.1:4187';
const base = `http://${host}`;
function request(action, origin = base) {
  const req = { method: 'POST', url: '/api/local-shortcuts/' + action, headers: { host, origin }, socket: { remoteAddress: '127.0.0.1' } };
  return handleShortcut(req, { writeHead: status => ({ end: data => [status, JSON.parse(data)] }) }, base);
}

test('only same-origin requests can list local shortcuts', () => {
  expect(request('list', 'https://example.org')[0]).toBe(403);
  expect(execFile).not.toHaveBeenCalled();
});

test.runIf(process.platform === 'win32')('only explicitly installed shortcuts are offered and launched', () => {
  expect(request('list')).toEqual([200, ['My Tool']]);
  expect(request('open/notes.txt')[0]).toBe(404);
  expect(request('open/unknown')[0]).toBe(404);
  expect(execFile).not.toHaveBeenCalled();
  request('open/My%20Tool');
  expect(execFile).toHaveBeenCalledOnce();
  expect(execFile.mock.calls[0][2].env.PROJWALL_SHORTCUT).toMatch(/\\\.projwall\\shortcuts\\My Tool\.lnk$/);
});
