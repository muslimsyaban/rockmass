import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const JSZip = require('../vendor/jszip.min.js');
const { analyzeStation } = await import('../js/analysis.js');
const { buildConclusion } = await import('../js/conclusion.js');
const { clusterSets } = await import('../js/structure.js');

const zip = await JSZip.loadAsync(readFileSync(new URL('./fixtures/Latihan_RockMass_dummy.zip', import.meta.url)));
const fresh = async () => {
  const s = JSON.parse(await zip.file('sesi.json').async('string'));
  for (const st of s.stations) {
    const r = clusterSets(st.joints);
    for (const j of st.joints) j.set = r.sets.find((x) => x.members.includes(j.id))?.name ?? '';
  }
  return s;
};
const text = (c) => Object.values(c).flat().join('\n');

test('ST-01 planar case: SMR class V, potential planar sliding, Romana re-excavation', async () => {
  const st = (await fresh()).stations[0];
  const r = analyzeStation(st);
  assert.deepEqual(r.missing, []);
  assert.equal(r.rmr.value, 51);
  assert.equal(r.smr.min.cls.label, 'V');
  const c = buildConclusion(r, st);
  assert.match(c.potensi.join(' '), /bidang/);
  assert.match(c.potensi.join(' '), /J1/);
  assert.match(c.rekomendasi.join(" "), /gali ulang/i);
  for (const k of ['temuan', 'analisis', 'potensi', 'rekomendasi']) assert.ok(c[k].length > 0, k);
});
test('ST-02 toppling and ST-03 wedge are found', async () => {
  const s = await fresh();
  assert.match(buildConclusion(analyzeStation(s.stations[1]), s.stations[1]).potensi.join(' '), /toppling/);
  assert.match(buildConclusion(analyzeStation(s.stations[2]), s.stations[2]).potensi.join(' '), /baji/);
});
test('assumptions are stated in the analysis text', async () => {
  const st = (await fresh()).stations[1]; // literature UCS
  assert.match(text(buildConclusion(analyzeStation(st), st)), /asumsi/i);
});
test('no sets applied: asks to group sets, no conclusion', async () => {
  const st = (await fresh()).stations[0];
  for (const j of st.joints) j.set = '';
  const r = analyzeStation(st);
  assert.ok(r.missing.includes('Kelompokkan set dulu'));
  assert.equal(text(buildConclusion(r, st)), '');
});
test('input hash follows inputs, not notes', async () => {
  const st = (await fresh()).stations[0];
  const h = analyzeStation(st).inputHash;
  st.note = 'catatan lain';
  assert.equal(analyzeStation(st).inputHash, h);
  st.joints[0].dip += 1;
  assert.notEqual(analyzeStation(st).inputHash, h);
});
test('analysis params: user values override defaults', async () => {
  const st = (await fresh()).stations[0];
  st.analysis = { phi: 45 };
  const r = analyzeStation(st);
  assert.equal(r.params.phi, 45);
  assert.equal(r.kin.filter((k) => k.kind === 'bidang' && k.potential).length, 0);
});
test('weathering text reads naturally and bedding is not counted as random', async () => {
  const st = (await fresh()).stations[0];
  const r = analyzeStation(st);
  assert.ok(r.sets.some((s) => s.name === 'Bedding'));
  assert.equal(r.random, 2);
  const t = buildConclusion(r, st).temuan[0];
  assert.match(t, /lapuk ringan \(W2\)/);
});
