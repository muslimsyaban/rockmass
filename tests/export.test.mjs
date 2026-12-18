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
  assert.deepEqual(r.Kekar.map((k) => k.no), ['K1', 'K2', 'K1', 'K2']);
  assert.equal(r.Kekar[0].orientasi_input, '155/62');
  assert.equal(r.Kekar[0].spasi, '0.2-0.6 m');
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

test('I-5: photo entry names inside zip are safe and match Foto sheet', async () => {
  const s = sample();
  s.stations[0].id = 'HW/P6: "a"';
  s.stations[0].photos.push({ id: 'F01-abc', blobKey: 'k', lines: [] });
  const r = buildRows(s);
  assert.match(r.Foto[0].file, /^foto\/[A-Za-z0-9_.-]+\.jpg$/);
  const photos = { get: async () => new Blob([new Uint8Array([1])]), getAnnotated: async () => null };
  const zip = await JSZip.loadAsync(await buildZip(s, photos, 'uint8array'));
  assert.ok(zip.file(r.Foto[0].file), r.Foto[0].file);
});
test('I-9: times exported in local time, not UTC', () => {
  const prev = process.env.TZ;
  process.env.TZ = 'Asia/Makassar';
  const s = sample();
  s.stations[0].time = '2026-12-10T23:30:00Z';
  assert.equal(buildRows(s).Stasiun[0].waktu, '2026-12-11 07:30');
  process.env.TZ = prev;
});
test('empty sheets still carry header row', async () => {
  const s = newSession(); s.createdAt = '2026-12-11T10:00:00';
  addStation(s, { pit: 'Utara' });
  const zip = await JSZip.loadAsync(await buildZip(s, { get: async () => null, getAnnotated: async () => null }, 'uint8array'));
  const csv = (await zip.file('csv/Kekar.csv').async('string')).replace(/^﻿/, '');
  assert.match(csv, /^stasiun_id,no,set,jenis,dip_dir,dip/);
  assert.match((await zip.file('csv/Foto.csv').async('string')).replace(/^﻿/, ''), /^stasiun_id,foto_id,file/);
});

const { readZip } = await import('../js/export.js');
test('chart png per station goes into grafik/', async () => {
  const s = sample();
  const store = { get: async () => null, getAnnotated: async () => null, chart: async (st) => (st.joints.length ? new Blob([new Uint8Array([9])]) : null) };
  const zip = await JSZip.loadAsync(await buildZip(s, store, 'uint8array'));
  assert.ok(zip.file('grafik/ST-01_struktur.png'));
  assert.equal(zip.file('grafik/ST-03_struktur.png'), null);
});
test('readZip restores session and photos from an export', async () => {
  const s = sample();
  s.stations[0].photos.push({ id: 'F01-abc', blobKey: 'k', lines: [{ id: 'L', jointId: s.stations[0].joints[0].id, points: [] }] });
  const store = { get: async () => new Blob([new Uint8Array([7, 7])]), getAnnotated: async () => null };
  const back = await readZip(await buildZip(s, store, 'uint8array'));
  assert.equal(back.session.stations.length, 3);
  assert.equal(back.session.stations[0].photos[0].lines.length, 1);
  const blob = await back.photo(back.session.stations[0], back.session.stations[0].photos[0]);
  assert.deepEqual([...new Uint8Array(await blob.arrayBuffer())], [7, 7]);
});
test('readZip rejects a zip that is not an export', async () => {
  const z = new JSZip(); z.file('x.txt', 'hi');
  await assert.rejects(readZip(await z.generateAsync({ type: 'uint8array' })), /Bukan file ekspor/);
});

test('Kekar rows tell where each orientation came from', () => {
  const s = sample();
  s.stations[0].joints[0].src = 'sensor';
  const r = buildRows(s);
  assert.deepEqual(r.Kekar.slice(0, 2).map((k) => k.sumber_orientasi), ['sensor HP', 'manual']);
});
