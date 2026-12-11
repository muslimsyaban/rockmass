import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzedPractice } from './fixtures/analyzed.mjs';
const RT = await import('../js/rating.js');
const { rmrBasic } = await import('../js/rmr.js');
const { hbDefaults } = await import('../js/hoekbrown.js');
const { qValue } = await import('../js/q.js');
const { smrAll } = await import('../js/smr.js');
const { analyzeStation } = await import('../js/analysis.js');
const { buildConclusion, saveSummaryEdit } = await import('../js/conclusion.js');
const { conclusionText } = await import('../js/workbook.js');

test('I1: editing after inputs changed keeps the old hash so the warning stays', () => {
  const prev = { temuan: ['a'], analisis: ['b'], potensi: [], rekomendasi: ['mine'], edited: true, hash: 'old' };
  const next = saveSummaryEdit(prev, prev, 'temuan', 'typo fixed', 'new');
  assert.equal(next.hash, 'old');
  assert.deepEqual(next.temuan, ['typo fixed']);
  assert.equal(saveSummaryEdit(null, { temuan: [], analisis: [], potensi: [], rekomendasi: [] }, 'temuan', 'x', 'h1').hash, 'h1');
});
test('I2: unknown sigma-ci is not reported as 0 MPa', async () => {
  const { session } = await analyzedPractice();
  const st = session.stations[0];
  st.ucs = { value: null, source: null }; st.strength = null;
  const t = buildConclusion(analyzeStation(st), st).analisis.join(' ');
  assert.doesNotMatch(t, /σci 0 MPa/);
  assert.match(t, /σci belum ada/);
});
test('I3: field strength class beats literature UCS (spec 8.2 order)', () => {
  const st = { ucs: { value: 5.4, source: 'literatur' }, strength: 'R4', rqd: 70, water: 'lembab' };
  const crit = { name: 'J1', spacing: 'S3', persistence: 'P3', aperture: 'A3', roughness: 'K3', infilling: 'I4', weathering: 'W2' };
  const u = rmrBasic(st, crit).rows[0];
  assert.equal(u.input, 75);
  assert.equal(u.assumed, true);
  assert.equal(hbDefaults({ ...st, litho: 'batupasir' }, {}).sigci, 75);
});
test('I4: a fault is not a joint set in Jn', () => {
  const s = (name, planeType = 'kekar') => ({ name, planeType, jr: 'F', ja: 'B' });
  const r = qValue({ rqd: 70, water: 'kering' }, [s('J1'), s('J2'), s('Sesar', 'sesar')], 0, 2.5);
  assert.equal(r.rows.find((x) => x.param === 'Jn').rating, 4);
});
test('R5: Romana strict ">" boundaries for F1 and F2', () => {
  assert.equal(RT.rate(RT.SMR_F2, 45).rating, 0.85);
  assert.equal(RT.rate(RT.SMR_F2, 45.5).rating, 1);
  assert.equal(RT.rate(RT.SMR_F1, 30).rating, 0.4);
  assert.equal(RT.rate(RT.SMR_F1, 30.5).rating, 0.15);
});
test('R7: SMR above 100 still gives a recommendation', async () => {
  const { session } = await analyzedPractice();
  const st = session.stations[0];
  const r = analyzeStation(st);
  r.smr.min = { ...r.smr.min, value: 103, cls: RT.rate(RT.SMR_CLASS, 103).row };
  assert.match(buildConclusion(r, st).rekomendasi[0], /tanpa perlakuan/);
});
test('R8: mode follows geometry, out-of-slope steep set is planar', () => {
  const st = { slopeDipDir: 0, slopeDip: 60, excavation: 'mekanis' };
  const a = smrAll(50, st, [{ name: 'J1', dipDir: 0, dip: 80 }]).items[0];
  assert.equal(a.mode, 'bidang');
  assert.equal(a.value, 50);
  assert.equal(smrAll(50, st, [{ name: 'J2', dipDir: 180, dip: 80 }]).items[0].mode, 'toppling');
});
test('R10: stale edited conclusion is marked in the export text', async () => {
  const { session, results } = await analyzedPractice();
  const id = session.stations[0].id;
  results.set(id, { ...results.get(id), stale: true });
  assert.match(conclusionText(session, results), /Catatan: teks kesimpulan diubah sebelum data terakhir berubah/);
});
test('R14: assumed sigma-ci is flagged for Hoek-Brown', () => {
  assert.equal(hbDefaults({ litho: 'batupasir', ucs: { value: 5.4, source: 'literatur' } }, {}).sigciAssumed, true);
  assert.equal(hbDefaults({ litho: 'batupasir', ucs: { value: 30, source: 'lab' } }, {}).sigciAssumed, false);
});
