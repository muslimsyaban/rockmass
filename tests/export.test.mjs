import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.XLSX = require('../vendor/xlsx.full.min.js');
globalThis.JSZip = require('../vendor/jszip.min.js');
const { buildRows, exportFileName, buildZip } = await import('../js/export.js');
const { newSession, addStation, addJoint } = await import('../js/model.js');

function sample() {
  const s = newSession();
  s.createdAt = '2026-12-11T10:00:00';
  s.settings.orientFormat = 'strike';
  const a = addStation(s, { pit: 'Utara' });
  Object.assign(addJoint(a), { dipDir: 245, dip: 62, spacing: 'S3' });
  Object.assign(addJoint(a), { dipDir: 130, dip: 78 });
  const b = addStation(s, { pit: 'Utara' });
  Object.assign(addJoint(b), { dipDir: 10, dip: 40 });
  Object.assign(addJoint(b), { dipDir: 20, dip: 45 });
  addStation(s, { pit: 'Utara' }); // empty station
  return s;
}

test('one Kekar row per joint with station id and dip dir', () => {
  const r = buildRows(sample());
  assert.equal(r.Kekar.length, 4);
  assert.deepEqual(r.Kekar.map((k) => k.stasiun_id), ['ST-01', 'ST-01', 'ST-02', 'ST-02']);
  assert.equal(r.Kekar[0].dip_dir, 245);
  assert.equal(r.Kekar[0].orientasi_input, '155/62');
  assert.equal(r.Kekar[0].spasi, '0.2–0.6 m');
});
test('empty station still exported', () => {
  const r = buildRows(sample());
  assert.equal(r.Stasiun.length, 3);
  assert.equal(r.Stasiun[2].jumlah_kekar, 0);
});
test('file name uses date and pit, safe characters only', () => {
  assert.equal(exportFileName(sample()), 'RockMass_2026-12-11_Utara.zip');
  const s = sample(); s.stations[0].pit = "B/2: 'x'&y";
  assert.match(exportFileName(s), /^RockMass_2026-12-11_[A-Za-z0-9_.-]+\.zip$/);
  assert.equal(exportFileName(newSession()).endsWith('_NA.zip'), true);
});
test('zip contains xlsx with four sheets, json, csv', async () => {
  const s = sample();
  s.stations[0].photos.push({ id: 'P1', blobKey: 'k1', lines: [] });
  const photos = { get: async () => new Blob([new Uint8Array([1, 2, 3])]), getAnnotated: async () => new Blob([new Uint8Array([4])]) };
  const bytes = await buildZip(s, photos, 'uint8array');
  const zip = await JSZip.loadAsync(bytes);
  for (const f of ['data.xlsx', 'sesi.json', 'csv/Kekar.csv', 'csv/Stasiun.csv', 'foto/ST-01_P1.jpg', 'foto/ST-01_P1_garis.jpg']) assert.ok(zip.file(f), f);
  const wb = XLSX.read(await zip.file('data.xlsx').async('uint8array'));
  assert.deepEqual(wb.SheetNames, ['Stasiun', 'Kekar', 'Foto', 'Info']);
  assert.equal(JSON.parse(await zip.file('sesi.json').async('string')).stations.length, 3);
});
