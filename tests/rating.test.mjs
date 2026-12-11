import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/rating.js';
const { rate, rateId } = R;

test('RMR UCS steps (Bieniawski 1989)', () => {
  assert.equal(rate(R.RMR_UCS, 12).rating, 2);
  assert.equal(rate(R.RMR_UCS, 0.5).rating, 0);
  assert.equal(rate(R.RMR_UCS, 300).rating, 15);
  assert.equal(rate(R.RMR_UCS, 25).rating, 4);
});
test('RMR RQD steps', () => {
  assert.equal(rate(R.RMR_RQD, 74.9).rating, 13);
  assert.equal(rate(R.RMR_RQD, 90).rating, 20);
  assert.equal(rate(R.RMR_RQD, 10).rating, 3);
});
test('RMR class-id tables', () => {
  assert.equal(rateId(R.RMR_SPACING, 'S3').rating, 10);
  const best = ['RMR_PERSISTENCE', 'RMR_APERTURE', 'RMR_ROUGHNESS', 'RMR_INFILLING', 'RMR_WEATHERING'].map((k) => Math.max(...R[k].rows.map((r) => r.rating)));
  assert.equal(best.reduce((a, b) => a + b, 0), 30);
  assert.equal(rateId(R.RMR_WATER, 'lembab').rating, 10);
  assert.equal(rateId(R.RMR_SPACING, 'XX'), null);
});
test('SMR factors (Romana 1985)', () => {
  assert.equal(rate(R.SMR_F1, 3).rating, 1);
  assert.equal(rate(R.SMR_F1, 35).rating, 0.15);
  assert.equal(rate(R.SMR_F2, 40).rating, 0.85);
  assert.equal(rate(R.SMR_F3_PLANAR, -15).rating, -60);
  assert.equal(rate(R.SMR_F3_PLANAR, -10).rating, -50);
  assert.equal(rate(R.SMR_F3_PLANAR, 0).rating, -25);
  assert.equal(rate(R.SMR_F3_PLANAR, 10).rating, -6);
  assert.equal(rate(R.SMR_F3_PLANAR, 10.5).rating, 0);
  assert.equal(rate(R.SMR_F3_TOPPLE, 122).rating, -25);
  assert.equal(rate(R.SMR_F3_TOPPLE, 115).rating, -6);
  assert.equal(rate(R.SMR_F3_TOPPLE, 100).rating, 0);
});
test('Q Jw mapping and class labels', () => {
  assert.equal(rateId(R.Q_JW, 'basah').rating, 0.66);
  assert.equal(rate(R.Q_CLASS, 2.33).row.label, 'Buruk');
  assert.equal(rate(R.RMR_CLASS, 51).row.label, 'III');
  assert.equal(rate(R.SMR_CLASS, 0).row.label, 'V');
});
test('every table has a source and range tables ascend', () => {
  for (const [k, t] of Object.entries(R)) {
    if (!t || typeof t !== 'object' || !t.rows) continue;
    assert.ok(t.source && t.source.length > 10, `${k} source`);
    if ('min' in t.rows[0]) for (let i = 1; i < t.rows.length; i++) assert.ok(t.rows[i].min > t.rows[i - 1].min, `${k} ascending`);
  }
});
