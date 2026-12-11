import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toPole, fromPole, clusterSets, strikeRose, project } from '../js/structure.js';

const J = (id, dipDir, dip, planeType = 'kekar') => ({ id, dipDir, dip, planeType });
const angle = (a, b) => {
  const u = toPole(a.dipDir, a.dip), v = toPole(b.dipDir, b.dip);
  return Math.acos(Math.min(1, Math.abs(u[0] * v[0] + u[1] * v[1] + u[2] * v[2]))) * 180 / Math.PI;
};

test('pole vector round trip', () => {
  for (const [d, p] of [[0, 30], [245, 62], [130, 78], [359, 5], [90, 89]]) {
    const r = fromPole(toPole(d, p));
    assert.ok(Math.abs(r.dip - p) < 1e-6, `${d}/${p}`);
    assert.ok(Math.abs(((r.dipDir - d + 540) % 360) - 180) < 1e-6, `${d}/${p} -> ${r.dipDir}`);
  }
});
test('two clear sets plus one random joint', () => {
  const js = [J('a', 245, 62), J('b', 248, 60), J('c', 242, 65), J('d', 247, 63), J('e', 244, 59),
    J('f', 130, 78), J('g', 133, 80), J('h', 127, 76), J('i', 131, 79), J('x', 20, 20)];
  const r = clusterSets(js);
  assert.equal(r.sets.length, 2);
  assert.equal(r.sets[0].name, 'J1');
  assert.deepEqual(r.sets[0].members.sort(), ['a', 'b', 'c', 'd', 'e']);
  assert.deepEqual(r.sets[1].members.sort(), ['f', 'g', 'h', 'i']);
  assert.ok(angle(r.sets[0], { dipDir: 245, dip: 62 }) < 2);
  assert.deepEqual(r.random, ['x']);
});
test('near-vertical joints dipping opposite ways are one set', () => {
  const r = clusterSets([J('a', 10, 88), J('b', 190, 87), J('c', 12, 86), J('d', 188, 89)]);
  assert.equal(r.sets.length, 1);
  assert.equal(r.sets[0].members.length, 4);
});
test('too few joints give no set; bedding and missing orientation are skipped', () => {
  const r = clusterSets([J('a', 245, 62), J('b', 246, 61), J('c', 245, 62, 'bedding'), { id: 'n', dipDir: null, dip: null, planeType: 'kekar' }]);
  assert.equal(r.sets.length, 0);
  assert.deepEqual(r.random.sort(), ['a', 'b']);
});
test('strike rose is bidirectional in 10 degree bins', () => {
  const bins = strikeRose([J('a', 245, 62), J('b', 65, 40)]); // strikes 155 and 335 -> same axis
  assert.equal(bins.length, 18);
  assert.equal(bins[15], 2);
  assert.equal(bins.reduce((s, b) => s + b, 0), 2);
});
test('equal-area projection: vertical pole at centre, horizontal pole on rim', () => {
  const c = project(0, 0);
  assert.ok(Math.hypot(c.x, c.y) < 1e-9);
  const rim = project(90, 90); // dip 90 -> pole horizontal, trend 270
  assert.ok(Math.abs(Math.hypot(rim.x, rim.y) - 1) < 1e-9);
  assert.ok(rim.x < -0.99);
});
