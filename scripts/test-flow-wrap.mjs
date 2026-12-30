import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined,
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
const long = '这是一个很长的流程图任务，需要完整展示服务器数据整理、模型权重筛选与归档计划。'
  + 'SuperLongUnbrokenEnglishIdentifier_'.repeat(3) + '\n第二段：明确保留原来的换行。';
const task = (id, text) => ({ id, text, projectId: 'wrap', parentId: null, order: 1,
  done: false, doneAt: null, active: false, activeAt: null, createdAt: 1 });
const node = (key, taskId, y) => ({ key, taskId, text: taskId, sub: '', x: 40, y, w: 176, h: 60,
  kind: 'main', done: false, active: false });
const snapshot = { schemaVersion: 1, projects: [{ id: 'wrap', title: '长文字排版', note: '',
  x: 40, y: 100, w: 344, h: 280, z: 1, color: null, collapsed: false, createdAt: 1, updatedAt: 1,
  tasks: [task('long', long), task('below', '下方节点')] }],
  archives: [{ id: 'arc', kind: 'task', sourceProjectId: 'wrap', sourceProjectTitle: '长文字排版',
    title: '历史长任务', archivedAt: 1, stats: { total: 1, done: 0, active: 0 },
    payload: { kind: 'task', task: task('history', long), subtree: [task('history', long)], path: [] } }],
  viewport: { x: 0, y: 0, zoom: 1 }, settings: { theme: 'ink', gridSnap: true, focusMode: false },
  zOrder: {}, calendar: {} };
await page.route('**/autosync-storage.js', r => r.fulfill({ body: '', contentType: 'text/javascript' }));
await page.route('**/flow-storage.json', r => r.fulfill({ json: { flows: {} } }));
await page.addInitScript(({ snapshot, nodes }) => {
  if (localStorage.getItem('wrap-test')) return;
  localStorage.clear(); localStorage.setItem('wrap-test', '1');
  localStorage.setItem('projwall.board.v1', JSON.stringify(snapshot));
  localStorage.setItem('projwall.flow.storage.v1.wrap', JSON.stringify({ version: 1, nodes,
    edges: [{ id: 'edge', from: 'N1', to: 'N2', label: '' }], pan: { x: 0, y: 0 }, zoom: 1, updatedAt: 1 }));
}, { snapshot, nodes: [node('N1', 'long', 40), node('N2', 'below', 140),
  { ...node('N3', 'history', 40), x: 340 }] });
const open = async () => {
  await page.getByRole('button', { name: '打开流程图', exact: true }).click();
  await page.waitForSelector('.flow-node-content');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
};
const height = id => page.locator(`.flow-node[data-task-id="${id}"] .flow-node-box`).getAttribute('height').then(Number);
const fits = () => page.locator('.flow-node').evaluateAll(nodes => nodes.every(n => {
  const body = n.querySelector('.flow-node-body');
  const content = n.querySelector('.flow-node-content');
  return content.scrollWidth <= content.clientWidth + 1 && content.scrollHeight <= Number(body.getAttribute('height')) + 1;
}));
try {
  await page.goto(process.argv[2] ?? 'http://127.0.0.1:4173/');
  await open();
  const tall = await height('long');
  assert.ok(tall > 100);
  assert.ok(await height('history') > 100);
  assert.equal(await height('below'), 60);
  assert.equal(await fits(), true, 'all text contained without horizontal or vertical overflow');
  assert.equal(await page.locator('[data-task-id="long"] .flow-node-title').textContent(), long);
  const bottom = await page.locator('[data-task-id="below"] .flow-node-box').getAttribute('y').then(Number);
  assert.ok(bottom >= 40 + tall + 24, 'node below pushed clear of growing node');
  assert.equal(await page.locator('[data-task-id="long"] .flow-port').getAttribute('cy').then(Number), 40 + tall / 2);
  assert.match(await page.locator('.flow-edge').getAttribute('d'), new RegExp(`M 128 ${40 + tall} `));
  await page.getByTitle('放大', { exact: true }).click();
  await page.waitForTimeout(150);
  assert.equal(await height('long'), tall, 'zoom does not change intrinsic node size');
  // 编辑草稿时也随输入增高；Shift+Enter 保留显式换行。
  await page.locator('.flow-node[data-task-id="below"]').dblclick();
  await page.locator('.flow-inline-input').fill(long);
  await page.locator('.flow-inline-input').press('Shift+Enter');
  await page.locator('.flow-inline-input').press('End');
  await page.locator('.flow-inline-input').type('额外一行');
  await page.waitForTimeout(150);
  assert.ok(await height('below') > 100);
  await page.locator('.flow-inline-input').press('Enter');
  await page.waitForTimeout(150);
  assert.equal(await fits(), true);
  await page.locator('.flow-node[data-task-id="below"]').dblclick();
  await page.locator('.flow-inline-input').fill('简短任务');
  await page.locator('.flow-inline-input').press('Enter');
  await page.waitForTimeout(150);
  assert.equal(await height('below'), 60, 'shortened text shrinks node');
  for (const theme of ['ink', 'blush', 'glass', 'soft', 'pixel', 'pixel-dark']) {
    await page.getByRole('button', { name: '关闭流程图', exact: true }).click();
    await page.locator('.tb-theme-btn').click();
    await page.locator(`[data-theme-id="${theme}"]`).click();
    await open();
    assert.equal(await fits(), true, theme);
  }
  await page.getByTitle('适应画布', { exact: true }).click();
  await mkdir('shots', { recursive: true });
  await page.screenshot({ path: 'shots/flow-wrapped-nodes.png' });
  await page.waitForTimeout(650);
  await page.reload();
  await open();
  assert.equal(await height('long'), tall);
  assert.equal(await height('below'), 60);
  assert.equal(await fits(), true);
  const box = id => page.locator(`[data-task-id="${id}"] .flow-node-box`).boundingBox();
  const a = await box('long'), b = await box('below');
  await page.keyboard.down('Control');
  await page.mouse.move(a.x - 6, a.y - 6);
  await page.mouse.down();
  await page.mouse.move(b.x + 20, b.y + 10, { steps: 6 });
  await page.mouse.up();
  await page.keyboard.up('Control');
  await page.mouse.move(a.x + 16, a.y + 16);
  await page.mouse.down();
  await page.mouse.move(a.x + 46, a.y + 16, { steps: 5 });
  await page.mouse.up();
  const dx = (await box('long')).x - a.x;
  assert.ok(dx > 10 && Math.abs((await box('below')).x - b.x - dx) < 1, 'selected nodes move together');
  await page.keyboard.press('Delete');
  await page.waitForSelector('[data-task-id="below"] .flow-node-box', { state: 'detached' });
  assert.equal(await page.locator('.flow-node').count(), 1);
  await page.keyboard.press('Control+z');
  await page.waitForSelector('[data-task-id="below"] .flow-node-box');
  assert.equal(await page.locator('.flow-node').count(), 3);
  assert.deepEqual(errors, []);
  console.log('OK: Chinese/long English/newline wrapping, archived text, measured grow/shrink, draft editing, collision spacing, ports/edges, zoom, four themes and reload');
} finally { await browser.close(); }
