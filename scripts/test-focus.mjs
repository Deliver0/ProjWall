import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
mkdirSync('shots', { recursive: true });
import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined,
});
try {
  const page = await browser.newPage({ viewport: { width: 1680, height: 1000 } });
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  await page.goto(process.argv[2] ?? 'http://127.0.0.1:4173/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  // Give two demo projects an active task, independent of the shipped seed.
  for (let i = 0; i < 2; i++) {
    const card = page.locator('.card[data-project-id]').nth(i);
    if (await card.locator('.task.is-active').count() === 0) {
      await card.locator('.task:not(.is-done) .task-flag').first().click();
    }
  }

  for (const theme of ['ink', 'blush', 'glass', 'soft', 'pixel', 'pixel-dark']) {
    await page.locator('.tb-theme-btn').click();
    await page.locator(`[data-theme-id="${theme}"]`).click();
    const normalPaper = await page.locator('.card[data-project-id]').first().evaluate(el => getComputedStyle(el).backgroundColor);
    const before = await page.locator('.card[data-project-id]').evaluateAll(cards => cards.map(card => {
      const box = card.getBoundingClientRect();
      return { id: card.dataset.projectId, x: box.x, y: box.y, w: box.width, h: box.height };
    }));
    await page.keyboard.press('Control+Shift+f');
    await page.waitForTimeout(220);
    const read = () => page.evaluate(() => {
      const visible = el => getComputedStyle(el).visibility === 'visible';
      const active = [...document.querySelectorAll('.task.is-active .task-text')];
      const hidden = [...document.querySelectorAll('.card-header, .card-foot, .card-note, .task-check, .task-flag, .task-handle, .task-archive, .task-delete, .task-meta, .task:not(.is-active) .task-text, .trash')];
      return {
        activeCount: active.length,
        activeVisible: active.every(visible),
        weights: active.map(el => getComputedStyle(el).fontWeight),
        hiddenContent: hidden.every(el => !visible(el)),
        toolbarVisible: visible(document.querySelector('.toolbar')),
        surfaceHidden: [...document.querySelectorAll('.card')].every(el => !visible(el)),
        stripesHidden: [...document.querySelectorAll('.task.is-active')].every(el => getComputedStyle(el, '::before').visibility === 'hidden'),
      };
    });
    const focused = await read();
    assert(focused.activeCount > 0 && focused.activeVisible && focused.weights.every(weight => weight === '700'));
    assert(focused.hiddenContent && focused.toolbarVisible && focused.surfaceHidden && focused.stripesHidden);
    const focusCards = page.locator('.card.has-active');
    const firstToggle = focusCards.nth(0).locator('.task.is-active .task-focus-toggle').first();
    const secondToggle = focusCards.nth(1).locator('.task.is-active .task-focus-toggle').first();
    const textBefore = await firstToggle.textContent();
    const surface = el => {
      const style = getComputedStyle(el);
      return [style.backgroundColor, style.backgroundImage, style.boxShadow];
    };
    const plain = await firstToggle.evaluate(surface);
    await firstToggle.click();
    await secondToggle.focus();
    await secondToggle.press('Space');
    assert.equal(await firstToggle.getAttribute('aria-pressed'), 'true');
    assert.equal(await secondToggle.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('textarea.task-text').count(), 0);
    assert.equal(await firstToggle.textContent(), textBefore);
    await page.mouse.move(800, 800);
    await page.waitForFunction(el => {
      const style = getComputedStyle(el);
      return style.backgroundColor !== 'rgba(0, 0, 0, 0)' || style.backgroundImage !== 'none';
    }, await firstToggle.elementHandle());
    assert.notDeepEqual(await firstToggle.evaluate(surface), plain);
    const foreground = await firstToggle.evaluate(el => getComputedStyle(el).color);
    assert.notEqual(foreground, await page.locator('.task-focus-toggle[aria-pressed="false"]').first().evaluate(el => getComputedStyle(el).color));
    await firstToggle.screenshot({ path: `shots/focus-emphasis-${theme}.png` });
    await firstToggle.click();
    assert.equal(await firstToggle.getAttribute('aria-pressed'), 'false');
    assert.equal(await secondToggle.getAttribute('aria-pressed'), 'true');
    await secondToggle.click();
    assert.equal(await secondToggle.getAttribute('aria-pressed'), 'false');
    await page.locator('.task.is-active .task-text').first().hover();
    assert((await read()).hiddenContent, theme + ': hovering must not reveal hidden controls');
    if (theme === 'ink' || theme === 'blush' || theme === 'glass' || theme === 'soft' || theme === 'pixel' || theme === 'pixel-dark') {
      await page.mouse.move(800, 800);
      await page.screenshot({ path: `shots/focus-${theme}.png` });
    }
    await page.getByRole('button', { name: '聚焦', exact: true }).click();
    assert.equal(await page.locator('.card.is-focus').count(), 0);
    const after = await page.locator('.card[data-project-id]').evaluateAll(cards => cards.map(card => {
      const box = card.getBoundingClientRect();
      return { id: card.dataset.projectId, x: box.x, y: box.y, w: box.width, h: box.height };
    }));
    assert.deepEqual(after, before, `${theme}: focus must preserve card geometry`);
    const restored = await page.locator('.card[data-project-id]').first().evaluate(el => getComputedStyle(el).backgroundColor);
    assert.equal(restored, normalPaper);
    console.log(`OK ${theme}: only active text visible, weight 700, hover stays clean, restoration and geometry`);
  }
  const normalText = page.locator('.task.is-active .task-text').first();
  await normalText.click();
  const editor = page.locator('textarea.task-text');
  assert.equal(await editor.count(), 1, 'normal mode still edits on click');
  const finalText = (await editor.inputValue()) + ' · 测试';
  await editor.fill(finalText);
  await page.keyboard.press('Control+Shift+f');
  assert.equal(await editor.count(), 0);
  assert.equal(await page.locator('.task.is-active .task-focus-toggle').first().textContent(), finalText);
  await page.keyboard.press('Control+Shift+f');
  assert.equal(await normalText.textContent(), finalText);
  const activeCard = page.locator('.card.has-active').first();
  await activeCard.locator('[title="折叠"]').click();
  assert.equal(await activeCard.locator('.task').count(), 0);
  await page.keyboard.press('Control+Shift+f');
  assert(await activeCard.locator('.task.is-active .task-text').first().isVisible());
  await page.keyboard.press('Control+Shift+f');
  assert.equal(await activeCard.locator('.task').count(), 0);
  assert(await activeCard.locator('[title="展开"]').isVisible());
  console.log('OK: collapsed project exposes active text during focus and stays collapsed afterwards');
  // Focus preserves the enabled timer and its running/paused state.
  await page.getByRole('button', { name: '倒计时', exact: true }).click();
  await page.locator('.cd-main').click();
  await page.keyboard.press('Control+Shift+f');
  assert(await page.locator('.cd-card').isVisible());
  assert.equal(await page.locator('.cd-card').getAttribute('data-phase'), 'running');
  const remaining = await page.locator('.cd-time').textContent();
  await page.waitForTimeout(1200);
  assert.notEqual(await page.locator('.cd-time').textContent(), remaining);
  await page.locator('.cd-main').click();
  assert.equal(await page.locator('.cd-card').getAttribute('data-phase'), 'paused');
  const paused = await page.locator('.cd-time').textContent();
  await page.waitForTimeout(1200);
  assert.equal(await page.locator('.cd-time').textContent(), paused);
  await page.locator('.cd-main').click();
  await page.keyboard.press('Control+Shift+f');
  assert.equal(await page.locator('.cd-card').getAttribute('data-phase'), 'running');
  await page.keyboard.press('Control+Shift+f');
  await page.locator('.cd-close').click();
  assert.equal(await page.locator('.cd-card').count(), 0);
  await page.getByRole('button', { name: '倒计时', exact: true }).click();
  assert(await page.locator('.cd-card').isVisible());
  console.log('OK: focus timer remains visible, ticks, pauses, resumes and toggles');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
