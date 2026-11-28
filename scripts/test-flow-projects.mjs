// 隔离浏览器 + 确定性快照：全项目流程图、归档子树、同步与新建项目。
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const url = process.argv[2] ?? 'http://127.0.0.1:4173/';
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined,
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
const task = (id, projectId, parentId = null, done = false) => ({
  id, projectId, parentId, text: id, order: id === 'child' ? 2 : 1,
  done, doneAt: done ? 1 : null, active: false, activeAt: null, createdAt: 1,
});
const project = (id, x, tasks) => ({ id, title: id, note: '', x, y: 100, w: 340, h: 280,
  z: 1, color: null, collapsed: false, createdAt: 1, updatedAt: 1, tasks });
const archived = (pid, root, children = []) => ({
  id: `arc-${root.id}`, kind: 'task', sourceProjectId: pid, sourceProjectTitle: 'old title',
  title: root.text, archivedAt: 2, stats: { total: 1, done: 0, active: 0 },
  payload: { kind: 'task', task: root, subtree: [root, ...children], path: [] },
});
const snapshot = {
  schemaVersion: 1,
  projects: [project('ordinary', 40, [task('parent', 'ordinary'), task('child', 'ordinary', 'parent')]),
    project('configured', 440, [task('live', 'configured')])],
  archives: [archived('ordinary', task('history', 'ordinary'), [task('history-child', 'ordinary', 'history', true)]),
    archived('configured', task('old-static', 'configured')),
    archived('other-project', task('foreign-history', 'other-project'))],
  viewport: { x: 0, y: 0, zoom: 1 }, settings: { theme: 'glass', gridSnap: true, focusMode: false },
  zOrder: {}, calendar: {},
};
const node = (key, taskId, x) => ({ key, taskId, text: taskId, sub: '', x, y: 80,
  w: 176, h: 60, kind: 'main', done: false, active: false });
const configured = { version: 1, projectId: 'configured', title: 'configured', subtitle: '',
  width: 960, height: 640, nodeWidth: 176, nodeHeight: 60, colors: {}, notes: [], links: [],
  nodes: [node('S0', 'old-static', 70), node('S1', 'live', 400)],
  edges: [{ id: 'existing-edge', from: 'S0', to: 'S1', label: '原有连线' }],
};
await page.route('**/flow-storage.json', r => r.fulfill({ json: { flows: { configured } } }));
// 外部 ServerHub 迁移脚本会向看板注入服务器项目；隔离本测试的确定性数据。
await page.route('**/autosync-storage.js', r => r.fulfill({ contentType: 'text/javascript', body: '' }));
await page.addInitScript(({ snapshot }) => {
  if (!localStorage.getItem('flow-test-initialized')) {
    localStorage.clear();
    localStorage.setItem('projwall.board.v1', JSON.stringify(snapshot));
    localStorage.setItem('flow-test-initialized', 'yes');
    localStorage.setItem('projwall.flow.storage.v1.configured', JSON.stringify({
      version: 1, nodes: [{ key: 'S0', taskId: 'old-static', text: 'stale', sub: '', x: 150, y: 80,
        w: 176, h: 60, kind: 'main', done: false, active: true },
        { key: 'S1', taskId: 'live', text: 'live', sub: '', x: 480, y: 80,
          w: 176, h: 60, kind: 'main', done: false, active: false }],
      edges: [{ id: 'existing-edge', from: 'S0', to: 'S1', label: '原有连线' }],
      pan: { x: 0, y: 0 }, zoom: 1, updatedAt: 1,
    }));
  }
}, { snapshot });
const card = id => page.locator(`.card[data-project-id="${id}"]`);
const open = async id => {
  await card(id).getByRole('button', { name: '打开流程图', exact: true }).click();
  await page.waitForSelector('.flow-svg');
};
const close = () => page.getByRole('button', { name: '关闭流程图', exact: true }).click();
const checkWheelZoom = async projectId => {
  const readZoom = () => page.evaluate(id => JSON.parse(localStorage.getItem('projwall.flow.storage.v1.' + id)).zoom, projectId);
  const svg = page.locator('.flow-svg');
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const initial = await readZoom();
  await svg.hover({ position: { x: 190, y: 130 } });
  await page.mouse.wheel(0, -120);
  await page.waitForFunction(({ projectId, initial }) =>
    JSON.parse(localStorage.getItem('projwall.flow.storage.v1.' + projectId)).zoom > initial,
  { projectId, initial }, { timeout: 2000 });
  await page.mouse.wheel(0, 120);
  await page.waitForFunction(({ projectId, initial }) =>
    Math.abs(JSON.parse(localStorage.getItem('projwall.flow.storage.v1.' + projectId)).zoom - initial) < 0.00001,
  { projectId, initial }, { timeout: 2000 });
};
const readBoard = () => page.evaluate(() => JSON.parse(localStorage.getItem('projwall.board.v1')));
try {
  await page.goto(url);
  assert.equal(await page.locator('.flow-open-btn').count(), 2);
  await open('ordinary');
  await checkWheelZoom('ordinary');
  await close();
  await open('ordinary');
  await checkWheelZoom('ordinary');
  assert.equal(await page.locator('.flow-node').count(), 4);
  assert.equal(await page.locator('.flow-node[data-archived="true"]').count(), 2);
  assert.equal(await page.locator('.flow-edge-group').count(), 2, 'active and archived parent-child edges');
  assert.equal(await page.locator('[data-task-id="foreign-history"]').count(), 0);
  const history = page.locator('.flow-node[data-task-id="history"]');
  await history.dblclick();
  assert.equal(await page.locator('.flow-inline-input').count(), 0, 'history remains read-only');
  await history.locator('.flow-status-dot').click();
  await page.getByTitle('新增节点 (N)', { exact: true }).click();
  await page.locator('.flow-inline-input').fill('from-flow');
  await page.locator('.flow-inline-input').press('Enter');
  await page.waitForTimeout(750);
  let board = await readBoard();
  const activeTasks = board.projects[0].tasks;
  assert.equal(activeTasks.length, 3, 'history must not resurrect on edit');
  assert.equal(activeTasks.find(t => t.id === 'child').parentId, 'parent', 'hierarchy preserved');
  assert.deepEqual(board.archives, snapshot.archives);
  const addedId = activeTasks.find(t => t.text === 'from-flow').id;
  await page.locator(`.flow-node[data-task-id="${addedId}"] .flow-status-dot`).click();
  await page.locator(`.flow-node[data-task-id="${addedId}"] .flow-status-dot`).click();
  await page.waitForTimeout(750);
  board = await readBoard();
  assert.equal(board.projects[0].tasks.find(t => t.id === addedId).done, true);
  await mkdir('shots', { recursive: true });
  await page.screenshot({ path: 'shots/flow-all-projects.png' });
  await close();
  await card('ordinary').locator('.task[data-task-id="parent"]').hover();
  await card('ordinary').locator('.task[data-task-id="parent"] .task-archive').click();
  await open('ordinary');
  assert.equal(await page.locator('.flow-node[data-archived="true"]').count(), 4, 'newly archived subtree stays in graph');
  await page.getByTitle('重置为初始流程图', { exact: true }).click();
  assert.equal(await page.locator('.flow-node[data-archived="true"]').count(), 4, 'reset retains history');
  await close();
  await open('configured');
  assert.equal(await page.locator('[data-node-key="S0"] .flow-node-box').getAttribute('x'), '150');
  assert.equal(await page.locator('[data-edge-id="existing-edge"]').count(), 1);
  assert.equal(await page.locator('[data-node-key="S0"]').getAttribute('data-archived'), 'true');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('projwall.board.v1'))
    .archives.some((item) => item.sourceProjectId === 'ordinary' && item.title === 'parent'));
  const beforeHide = await readBoard();
  await page.locator('[data-node-key="S1"] .flow-node-box').click();
  await page.keyboard.press('Delete');
  assert.equal(await page.locator('[data-node-key="S1"]').count(), 0, 'Delete hides active node');
  assert.equal(await page.locator('[data-edge-id="existing-edge"]').count(), 0, 'attached edge is hidden');
  await page.locator('[data-node-key="S0"] .flow-node-box').click();
  await page.keyboard.press('Delete');
  assert.equal(await page.locator('[data-node-key="S0"]').count(), 0, 'Delete hides archived node');
  assert.deepEqual(await readBoard(), beforeHide, 'hiding updates neither tasks nor archive');
  await close();
  await page.reload();
  await open('configured');
  assert.equal(await page.locator('.flow-node').count(), 0, 'hidden nodes stay hidden after reload');
  assert.equal(await page.locator('[data-edge-id="existing-edge"]').count(), 0);
  await page.keyboard.press('Control+z');
  assert.equal(await page.locator('[data-node-key="S0"]').getAttribute('data-archived'), 'true');
  assert.equal(await page.locator('[data-node-key="S0"] .flow-node-box').getAttribute('x'), '150');
  assert.equal(await page.locator('[data-node-key="S1"]').count(), 0, 'undo restores the last hidden node');
  assert.equal(await page.locator('[data-edge-id="existing-edge"]').count(), 0);
  await page.keyboard.press('Control+z');
  assert.equal(await page.locator('[data-node-key="S1"]').count(), 1);
  assert.equal(await page.locator('[data-edge-id="existing-edge"]').count(), 1);
  assert.deepEqual(await readBoard(), beforeHide, 'undo only updates the flow layout');
  await close();
  await page.reload();
  await open('configured');
  assert.equal(await page.locator('.flow-node').count(), 2, 'undo survives reload');
  await page.getByTitle('新增节点 (N)', { exact: true }).click();
  await page.locator('.flow-inline-input').press('Enter');
  await page.waitForTimeout(750);
  board = await readBoard();
  assert.equal(board.projects[1].tasks.some(t => t.id === 'old-static'), false);
  await close();
  await page.getByRole('button', { name: '新建项目', exact: true }).click();
  const newCard = page.locator('.card').last();
  await newCard.getByRole('button', { name: '打开流程图', exact: true }).click();
  await page.waitForSelector('.flow-svg');
  assert.equal(await page.locator('.flow-node').count(), 0);
  await page.getByTitle('新增节点 (N)', { exact: true }).click();
  await page.locator('.flow-inline-input').fill('new-project-task');
  await page.locator('.flow-inline-input').press('Enter');
  await close();
  // 任务从卡片添加也自动进入图。
  await newCard.locator('.card-add').click();
  await page.locator('textarea.task-text').fill('from-card');
  await page.locator('textarea.task-text').blur();
  await page.waitForTimeout(750);
  await newCard.getByRole('button', { name: '打开流程图', exact: true }).click();
  await page.waitForSelector('.flow-svg');
  assert.equal(await page.locator('.flow-node').count(), 2);
  assert.match(await page.locator('.flow-svg').textContent(), /from-card/);
  await close();
  await page.reload();
  await open('ordinary');
  assert.equal(await page.locator('.flow-node[data-archived="true"]').count(), 4);
  await close();
  await page.getByTitle('归档池', { exact: true }).click();
  await page.locator('.arc-item').filter({ has: page.locator('.arc-name', { hasText: /^parent$/ }) })
    .getByTitle('恢复到墙上', { exact: true }).click();
  await page.locator('.archive-panel .icon-btn').filter({ has: page.locator('svg.lucide-x') }).click();
  await open('ordinary');
  assert.equal(await page.locator('.flow-node[data-task-id="parent"]').count(), 1, 'restore does not duplicate node');
  assert.equal(await page.locator('.flow-node[data-task-id="parent"]').getAttribute('data-archived'), null);
  assert.equal(await page.locator('.flow-node[data-archived="true"]').count(), 2);
  await close();
  // 无定义文件时普通项目仍可使用。
  await page.waitForTimeout(750); // 看板按500ms防抖写盘，等恢复结果落盘后再刷新。
  await page.route('**/flow-storage.json', r => r.fulfill({ status: 404, body: '' }));
  await page.reload();
  await open('ordinary');
  assert.equal(await page.locator('.flow-node[data-archived="true"]').count(), 2);
  assert.deepEqual(errors, []);
  console.log('OK: all/new projects, card-added tasks, archived subtrees/isolation/restore, read-only history, no resurrection, hierarchy/status sync, saved legacy geometry/edges, reset/reload and missing-definition fallback');
} finally {
  await browser.close();
}
