import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.route('**/autosync-storage.js', r => r.fulfill({ contentType: 'text/javascript', body: '' }));
const project = (id, x) => ({ id, title: id, note: '', x, y: 160, w: 240, h: 160,
  z: 1, color: null, collapsed: false, createdAt: 1, updatedAt: 1, tasks: [] });
const initial = { schemaVersion: 1, projects: [project('A',80),project('B',400),project('C',800)],
  archives: [], viewport: { x: 0, y: 0, zoom: 1 }, settings: { theme: 'glass', gridSnap: true, focusMode: false }, zOrder: {}, calendar: {} };
await page.addInitScript(initial => {
  if (!localStorage.getItem('selection-test')) {
    localStorage.clear(); localStorage.setItem('selection-test','1');
    localStorage.setItem('projwall.board.v1',JSON.stringify(initial));
  }
}, initial);
const selected = () => page.locator('.card.is-selected').evaluateAll(els => els.map(e => e.dataset.projectId).sort());
const box = id => page.locator(`.card[data-project-id="${id}"]`).boundingBox();
const board = () => page.evaluate(() => JSON.parse(localStorage.getItem('projwall.board.v1')));
const positions = async () => (await board()).projects.map(p => [p.id,p.x,p.y]);
const marquee = async (x1,y1,x2,y2) => {
  await page.keyboard.down('Control'); await page.mouse.move(x1,y1); await page.mouse.down();
  await page.mouse.move(x2,y2,{steps:10});
  assert.equal(await page.locator('.project-marquee').count(),1);
  await page.mouse.up(); await page.keyboard.up('Control');
  assert.equal(await page.locator('.project-marquee').count(),0);
};
const startMove = async (id,dx,dy) => {
  const b=await box(id); const x=b.x+100*(await board()).viewport.zoom, y=b.y+20*(await board()).viewport.zoom;
  await page.mouse.move(x,y); await page.mouse.down(); await page.mouse.move(x+dx,y+dy,{steps:10});
};
const settle = () => page.waitForTimeout(750);
try {
  await page.goto(process.argv[2] ?? 'http://127.0.0.1:4173/');
  await page.waitForSelector('.card');
  // 框只碰B左上角，不完全包含它；拖框期间不移动画布。
  const transform = await page.locator('.canvas').getAttribute('style');
  await marquee(30,120,410,170);
  assert.deepEqual(await selected(),['A','B']);
  assert.equal(await page.locator('.canvas').getAttribute('style'),transform);
  await startMove('A',96,64);
  assert.equal(Math.round((await box('A')).x),176);
  assert.equal(Math.round((await box('B')).x),496);
  assert.deepEqual(await positions(),[['A',80,160],['B',400,160],['C',800,160]],'preview does not write board');
  await page.mouse.up(); await settle();
  assert.deepEqual(await positions(),[['A',176,224],['B',496,224],['C',800,160]]);
  assert.deepEqual(await selected(),['A','B']);
  await page.keyboard.press('Control+z'); await settle();
  assert.deepEqual(await positions(),[['A',80,160],['B',400,160],['C',800,160]],'one undo restores whole group');
  await page.keyboard.press('Control+Shift+z'); await settle();
  assert.deepEqual(await positions(),[['A',176,224],['B',496,224],['C',800,160]]);
  // 从另一张被选中的项目拖动，整组到边界后相对位置不变。
  await startMove('B',-1200,-700); await page.mouse.up(); await settle();
  assert.deepEqual(await positions(),[['A',0,0],['B',320,0],['C',800,160]]);
  await page.keyboard.press('Control+z'); await settle();
  // Escape取消进行中的组拖动，不提交；也清除选中。
  const beforeCancel = await positions();
  await startMove('A',80,80); await page.keyboard.press('Escape'); await page.mouse.up(); await settle();
  assert.deepEqual(await positions(),beforeCancel); assert.deepEqual(await selected(),[]);
  assert.equal(Math.round((await box('A')).x),176);
  await marquee(510,240,170,210); // 反向拖框
  assert.deepEqual(await selected(),['A','B']);
  await mkdir('shots',{recursive:true});
  await page.screenshot({path:'shots/project-multiselect.png'});
  await page.mouse.click(1100,850); assert.deepEqual(await selected(),[]);
  // 无修饰键空白拖动仍是画布平移。
  const beforePan = await page.locator('.canvas').getAttribute('style');
  await page.mouse.move(1100,850); await page.mouse.down(); await page.mouse.move(1150,890,{steps:8}); await page.mouse.up();
  assert.notEqual(await page.locator('.canvas').getAttribute('style'),beforePan);
  await settle();
  // 刷新后位置保留、选择状态不持久化。
  await page.reload(); await page.waitForSelector('.card');
  assert.deepEqual(await positions(),beforeCancel); assert.deepEqual(await selected(),[]);
  // 确定性缩放视口，验证屏幕位移/zoom换算及框选相交。
  await page.evaluate(initial => {
    initial.viewport={x:25,y:65,zoom:0.5};
    localStorage.setItem('projwall.board.v1',JSON.stringify(initial));
  },initial);
  await page.reload(); await page.waitForSelector('.card');
  await marquee(50,130,230,150);
  assert.deepEqual(await selected(),['A','B']);
  await startMove('B',48,32); await page.mouse.up(); await settle();
  assert.deepEqual(await positions(),[['A',176,224],['B',496,224],['C',800,160]]);
  await page.keyboard.press('Escape');
  // 普通单卡拖动继续生效。
  await startMove('C',40,24); await page.mouse.up(); await settle();
  const single = (await positions()).find(p=>p[0]==='C');
  assert.deepEqual(single,['C',880,208]);
  // 从卡片内Ctrl拖选，不触发任务/Rnd拖动；空框清空选中。
  await marquee(120,190,285,210);
  assert.deepEqual(await selected(),['A','B']);
  await marquee(1100,600,1200,700); assert.deepEqual(await selected(),[]);
  assert.equal((await board()).projects.length,3,'no accidental new project');
  assert.deepEqual(errors,[]);
  console.log('OK: touch intersection, reverse/card-origin selection, group preview/save, shared boundary clamp, one-step undo/redo, Escape, pan, zoom, single drag, refresh and empty selection');
} finally { await browser.close(); }
