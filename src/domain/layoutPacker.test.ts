import { expect, test } from 'vitest';
import { projectSlot, type Rect } from './layoutPacker';

const target = { x: 544, y: 312, w: 344, h: 280 };
const view = { x: 0, y: 56, w: 1440, h: 844 };

test('keeps a clear click position, fills adjacent slots without moving cards', () => {
  const cards: Rect[] = [];
  for (let i = 0; i < 12; i++) {
    const slot = projectSlot(cards, target, { ...view, h: 1200, w: 1800 });
    expect(slot).not.toBeNull();
    const card = { ...target, ...slot };
    if (!i) expect(card).toEqual(target);
    if (i === 1) expect(card).toEqual({ ...target, x: 904 });
    for (const other of cards) {
      expect(Math.abs(card.x-other.x) >= 360 || Math.abs(card.y-other.y) >= 296).toBe(true);
    }
    cards.push(card);
  }
});

test('respects resized cards, off-grid edges, zoomed bounds and a full viewport', () => {
  const card = { x: 300, y: 0, w: 513, h: 900 };
  expect(projectSlot([card], target, view)).toEqual({ x: 832, y: 312 });
  const zoomed = { x: 900.5, y: 200, w: 400, h: 450 };
  expect(projectSlot([], target, zoomed)).toEqual({ x: 904, y: 312 });
  expect(projectSlot([zoomed], target, zoomed)).toBeNull();
  expect(projectSlot([], target, { x: 11900, y: 7900, w: 800, h: 600 })).toBeNull();
});
