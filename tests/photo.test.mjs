import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toNorm, hitTest, setColor, fitSize } from '../js/photo.js';

test('toNorm scales to 0..1', () => {
  assert.deepEqual(toNorm(500, 250, 1000, 500), { x: 0.5, y: 0.5 });
});
const L = (id, pts) => ({ id, jointId: 'j', points: pts.map(([x, y]) => ({ x, y })) });
test('hitTest finds line near a middle segment', () => {
  const lines = [L('a', [[0.1, 0.1], [0.5, 0.1], [0.5, 0.9]])];
  assert.equal(hitTest(lines, 0.51, 0.5, 0.02), 'a');
  assert.equal(hitTest(lines, 0.8, 0.5, 0.02), null);
});
test('hitTest picks nearest of overlapping lines', () => {
  const lines = [L('far', [[0, 0.52], [1, 0.52]]), L('near', [[0, 0.505], [1, 0.505]])];
  assert.equal(hitTest(lines, 0.5, 0.5, 0.05), 'near');
});
test('set colors fixed and distinct', () => {
  const c = ['J1', 'J2', 'J3', 'J4', 'bedding', 'sesar'].map(setColor);
  assert.equal(new Set(c).size, c.length);
  assert.equal(setColor('J1'), setColor('J1'));
  assert.ok(setColor('J9'));
});
test('fitSize caps longest edge at 2560 keeping ratio', () => {
  assert.deepEqual(fitSize(4000, 3000, 2560), { w: 2560, h: 1920 });
  assert.deepEqual(fitSize(3000, 4000, 2560), { w: 1920, h: 2560 });
  assert.deepEqual(fitSize(1200, 800, 2560), { w: 1200, h: 800 });
});
import { simplify } from '../js/photo.js';
test('simplify reduces a noisy straight stroke to its ends', () => {
  const pts = Array.from({ length: 50 }, (_, i) => ({ x: i / 49, y: 0.5 + (i % 2 ? 0.001 : -0.001) }));
  const s = simplify(pts, 0.005);
  assert.equal(s.length, 2);
  assert.deepEqual(s[0], pts[0]);
  assert.deepEqual(s[1], pts[49]);
});
test('simplify keeps a real bend', () => {
  const pts = [{ x: 0, y: 0 }, { x: 0.25, y: 0.25 }, { x: 0.5, y: 0.5 }, { x: 0.75, y: 0.25 }, { x: 1, y: 0 }];
  assert.equal(simplify(pts, 0.01).length, 3);
});
