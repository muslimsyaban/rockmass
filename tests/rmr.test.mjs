import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rmrBasic, criticalForRmr } from '../js/rmr.js';

const crit = { name: 'J1', spacing: 'S3', persistence: 'P3', aperture: 'A3', roughness: 'K3', infilling: 'I4', weathering: 'W2' };
const st = (o) => ({ ucs: { value: 12, source: 'estimasi' }, strength: 'R2', rqd: 70, jv: null, water: 'lembab', ...o });

test('hand case totals 51, class III, every row sourced', () => {
  const r = rmrBasic(st({}), crit);
  assert.equal(r.ok, true);
  assert.deepEqual(r.rows.map((x) => x.rating), [2, 13, 10, 2, 4, 3, 2, 5, 10]);
  assert.equal(r.value, 51);
  assert.equal(r.cls.label, 'III');
  for (const row of r.rows) assert.ok(row.source.length > 10, row.param);
});
test('RQD from Jv when RQD empty, flagged assumed', () => {
  const r = rmrBasic(st({ rqd: null, jv: 7 }), crit);
  const q = r.rows.find((x) => x.param === 'RQD');
  assert.equal(q.input, 92.5);
  assert.equal(q.rating, 20);
  assert.equal(q.assumed, true);
});
test('UCS from strength class midpoint when no value, flagged assumed', () => {
  const r = rmrBasic(st({ ucs: { value: null, source: null } }), crit);
  const u = r.rows.find((x) => x.param === 'UCS');
  assert.equal(u.input, 15);
  assert.equal(u.assumed, true);
});
test('literature UCS is flagged assumed', () => {
  const r = rmrBasic(st({ ucs: { value: 0.9, source: 'literatur' }, strength: null }), crit);
  assert.equal(r.rows[0].assumed, true);
  assert.equal(r.rows[0].rating, 0);
});
test('missing set condition is listed, never rated 0', () => {
  const r = rmrBasic(st({}), { ...crit, persistence: null });
  assert.equal(r.ok, false);
  assert.ok(r.missing.includes('Persistensi set J1'), r.missing.join());
});
test('missing station inputs are listed', () => {
  const r = rmrBasic(st({ ucs: { value: null }, strength: null, rqd: null, jv: null, water: null }), crit);
  assert.deepEqual(r.missing, ['UCS atau kelas kekuatan', 'RQD atau Jv', 'Air tanah']);
});
test('critical set: lowest SMR when available, else worst condition', () => {
  const sums = [{ ...crit, name: 'J1' }, { ...crit, name: 'J2', roughness: 'K5' }];
  assert.deepEqual(criticalForRmr(sums, { items: [{ name: 'J1', mode: 'bidang', value: 10 }, { name: 'J2', mode: 'toppling', value: 40 }] }), { set: sums[0], basis: 'smr' });
  assert.deepEqual(criticalForRmr(sums, null), { set: sums[1], basis: 'kondisi' });
});
