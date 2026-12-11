import { test } from 'node:test';
import assert from 'node:assert/strict';
import { qValue, jnFor } from '../js/q.js';
import { hoekBrown, hbDefaults } from '../js/hoekbrown.js';

const sums3 = [{ name: 'J1', jr: 'F', ja: 'B' }, { name: 'J2', jr: 'B', ja: 'B' }, { name: 'J3', jr: 'B', ja: 'C' }];
test('Jn from set count and random joints', () => {
  assert.deepEqual([jnFor(0, 0), jnFor(1, 0), jnFor(1, 2), jnFor(2, 0), jnFor(2, 1), jnFor(3, 0), jnFor(3, 1), jnFor(5, 0)], [1, 2, 3, 4, 6, 9, 12, 15]);
});
test('Q hand case: 70/12 x 1/1 x 1/2.5', () => {
  const r = qValue({ rqd: 70, water: 'lembab' }, sums3, 1, 2.5);
  assert.equal(r.ok, true);
  assert.ok(Math.abs(r.value - 70 / 12 / 2.5) < 1e-12);
  assert.equal(r.cls.label, 'Buruk');
  assert.equal(r.rows.find((x) => x.param === 'Jr/Ja').note, 'set J1');
});
test('RQD below 10 uses 10', () => {
  const r = qValue({ rqd: 5, water: 'kering' }, [sums3[0]], 0, 1);
  assert.ok(Math.abs(r.value - (10 / 2) * 1 * 1) < 1e-12);
});
test('Q missing Jr/Ja is reported', () => {
  const r = qValue({ rqd: 50, water: 'kering' }, [{ name: 'J1', jr: null, ja: 'B' }], 0, 2.5);
  assert.equal(r.ok, false);
  assert.ok(r.missing.includes('Jr dan Ja'));
});
test('Hoek-Brown 2002 closed form, GSI 50 mi 10 D 0', () => {
  const r = hoekBrown({ gsi: 50, mi: 10, D: 0 });
  assert.ok(Math.abs(r.mb - 10 * Math.exp(-50 / 28)) < 1e-12);
  assert.ok(Math.abs(r.mb - 1.6767) < 1e-4);
  assert.ok(Math.abs(r.s - 0.0038659) < 1e-6);
  assert.ok(Math.abs(r.a - 0.50573) < 1e-5);
});
test('Hoek-Brown D reduces mb and s', () => {
  const a = hoekBrown({ gsi: 50, mi: 10, D: 0 }), b = hoekBrown({ gsi: 50, mi: 10, D: 0.7 });
  assert.ok(b.mb < a.mb && b.s < a.s);
});
test('defaults: mi and D from tables flagged assumed; user values win', () => {
  const d = hbDefaults({ litho: 'batupasir', excavation: 'mekanis', ucs: { value: 12, source: 'estimasi' }, gsi: 55 }, {});
  assert.deepEqual([d.mi, d.miAssumed, d.D, d.DAssumed, d.sigci, d.gsi], [17, true, 0.7, true, 12, 55]);
  const u = hbDefaults({ litho: 'batubara', excavation: 'mekanis', ucs: { value: 8 } }, { mi: 12, D: 1 });
  assert.deepEqual([u.mi, u.miAssumed, u.D, u.DAssumed], [12, false, 1, false]);
  assert.equal(hbDefaults({ litho: 'batubara' }, {}).mi, null);
});
