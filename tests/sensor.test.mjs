import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planeFromEuler, steadyMean, applyCal, calFrom } from '../js/sensor.js';

const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) < tol, `${a} vs ${b}`);

test('phone flat on a horizontal plane reads dip 0', () => {
  near(planeFromEuler(0, 0, 0).dip, 0);
});

test('top edge raised 30° with top pointing north: plane dips 30 to the south', () => {
  const p = planeFromEuler(0, 30, 0);
  near(p.dip, 30); near(p.dipDir, 180);
});

test('right edge raised 40° (gamma -40), top north: plane dips 40 to the west', () => {
  const p = planeFromEuler(0, 0, -40);
  near(p.dip, 40); near(p.dipDir, 270);
});

test('heading turns the dip direction; alpha is counter-clockwise', () => {
  const p = planeFromEuler(90, 30, 0); // top of phone points west
  near(p.dip, 30); near(p.dipDir, 90);
});

test('phone pressed under an overhang (screen down) still gives the upward normal', () => {
  const p = planeFromEuler(0, 150, 0);
  near(p.dip, 30); near(p.dipDir, 0);
});

test('steadyMean refuses a shaky window and averages a still one', () => {
  const a = planeFromEuler(0, 30, 0).n, b = planeFromEuler(0, 31, 0).n, c = planeFromEuler(0, 36, 0).n;
  assert.equal(steadyMean([a, b, a, b], 1.5).ok, true);
  near(steadyMean([a, b, a, b], 1.5).dip, 30.5, 0.05);
  assert.equal(steadyMean([a, c], 1.5).ok, false);
  assert.equal(steadyMean([], 1.5).ok, false);
});

test('calibration offsets wrap across north and clamp dip', () => {
  const cal = calFrom({ dipDir: 2, dip: 40 }, { dipDir: 355, dip: 38 });
  assert.deepEqual(cal, { dDir: 7, dDip: 2 });
  assert.deepEqual(applyCal({ dipDir: 356, dip: 89.5 }, cal), { dipDir: 3, dip: 90 });
  assert.deepEqual(applyCal({ dipDir: 100, dip: 20 }, null), { dipDir: 100, dip: 20 });
});
