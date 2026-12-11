import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setSummaries } from '../js/sets.js';
import { intersection, toPole } from '../js/structure.js';

const J = (set, o) => ({ id: Math.random().toString(36).slice(2), set, planeType: 'kekar', dipDir: 245, dip: 62, ...o });
const st = (joints) => ({ joints });

test('mode per class field; tie goes to the worse class', () => {
  const [a] = setSummaries(st([J('J1', { spacing: 'S3' }), J('J1', { spacing: 'S3' }), J('J1', { spacing: 'S4' })]));
  assert.equal(a.spacing, 'S3');
  const [b] = setSummaries(st([J('J1', { spacing: 'S3' }), J('J1', { spacing: 'S4' })]));
  assert.equal(b.spacing, 'S4');
  const [c] = setSummaries(st([J('J1', { ja: 'B' }), J('J1', { ja: 'D' })]));
  assert.equal(c.ja, 'D');
});
test('all empty gives null; joints without set ignored', () => {
  const sums = setSummaries(st([J('J1', { spacing: null }), J('', { spacing: 'S1' })]));
  assert.equal(sums.length, 1);
  assert.equal(sums[0].spacing, null);
  assert.equal(sums[0].count, 1);
});
test('axial mean of opposite near-vertical measurements stays steep', () => {
  const [s] = setSummaries(st([J('J1', { dipDir: 5, dip: 80 }), J('J1', { dipDir: 185, dip: 80 })]));
  assert.ok(s.dip >= 89, `dip ${s.dip}`);
});
test('intersection of two planes lies in both planes and plunges down', () => {
  const a = { dipDir: 30, dip: 55 }, b = { dipDir: 115, dip: 58 };
  const i = intersection(a, b);
  const R = Math.PI / 180;
  const v = [Math.cos(i.plunge * R) * Math.sin(i.trend * R), Math.cos(i.plunge * R) * Math.cos(i.trend * R), -Math.sin(i.plunge * R)];
  for (const p of [a, b]) {
    const n = toPole(p.dipDir, p.dip);
    assert.ok(Math.abs(n[0] * v[0] + n[1] * v[1] + n[2] * v[2]) < 1e-9);
  }
  assert.ok(i.plunge > 0 && i.trend > 60 && i.trend < 85, JSON.stringify(i));
});
test('near-parallel planes have no intersection', () => {
  assert.equal(intersection({ dipDir: 30, dip: 55 }, { dipDir: 32, dip: 56 }), null);
});
test('bedding and fault planes without a set form their own sets', () => {
  const sums = setSummaries(st([J('', { planeType: 'bedding', dipDir: 250, dip: 8 }), J('', { planeType: 'bedding', dipDir: 252, dip: 9 }), J('', { planeType: 'kekar' })]));
  assert.deepEqual(sums.map((s) => s.name), ['Bedding']);
  assert.equal(sums[0].count, 2);
});
