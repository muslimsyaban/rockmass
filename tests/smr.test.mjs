import { test } from 'node:test';
import assert from 'node:assert/strict';
import { smrAll, angleDiff } from '../js/smr.js';

const slope = (o) => ({ slopeDipDir: 250, slopeDip: 55, excavation: 'mekanis', ...o });
const S = (name, dipDir, dip) => ({ name, dipDir, dip, planeType: 'kekar' });

test('angle difference wraps around north', () => {
  assert.equal(angleDiff(355, 5), 10);
  assert.equal(angleDiff(10, 350), 20);
  assert.equal(angleDiff(0, 180), 180);
});
test('planar set dipping out of the face gives SMR 0, class V', () => {
  const r = smrAll(51, slope({}), [S('J1', 248, 40)]);
  const it = r.items.find((i) => i.name === 'J1');
  assert.equal(it.mode, 'bidang');
  assert.deepEqual([it.A, it.F1, it.F2, it.F3, it.F4], [2, 1, 0.85, -60, 0]);
  assert.equal(it.value, 0);
  assert.equal(it.cls.label, 'V');
});
test('toppling set: F2 = 1 and F3 from dip sum', () => {
  const r = smrAll(40, slope({ slopeDipDir: 160, slopeDip: 45 }), [S('J3', 342, 77)]);
  const it = r.items[0];
  assert.equal(it.mode, 'toppling');
  assert.deepEqual([it.A, it.F1, it.F2, it.F3], [2, 1, 1, -25]);
  assert.equal(it.value, 15);
});
test('wedges only from pairs; one set gives none; min is lowest', () => {
  assert.equal(smrAll(51, slope({}), [S('J1', 248, 40)]).items.filter((i) => i.mode === 'baji').length, 0);
  const r = smrAll(60, slope({ slopeDipDir: 70, slopeDip: 60, excavation: 'presplit' }), [S('J1', 32, 55), S('J2', 115, 58)]);
  const w = r.items.find((i) => i.mode === 'baji');
  assert.ok(w && w.name === 'J1 x J2');
  assert.equal(r.min.value, Math.min(...r.items.map((i) => i.value)));
});
test('missing slope orientation or excavation is reported', () => {
  assert.deepEqual(smrAll(51, slope({ slopeDipDir: null }), [S('J1', 248, 40)]).missing, ['Orientasi lereng']);
  assert.deepEqual(smrAll(51, slope({ excavation: null }), [S('J1', 248, 40)]).missing, ['Metode penggalian']);
});
