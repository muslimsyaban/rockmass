import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzedPractice } from './fixtures/analyzed.mjs';
const { addAnalysisSheets, conclusionText } = await import('../js/workbook.js');
const { ALL_TABLES } = await import('../js/rating.js');

const { session, results } = await analyzedPractice();
const wb = XLSX.utils.book_new();
addAnalysisSheets(wb, session, results);

test('analysis sheets exist', () => {
  for (const n of ['Tabel_Rating', 'RMR', 'SMR', 'Q', 'HoekBrown', 'Kinematik', 'Kesimpulan']) assert.ok(wb.Sheets[n], n);
});
test('RMR total and SMR values are formulas, not numbers', () => {
  const rmr = XLSX.utils.sheet_to_json(wb.Sheets.RMR, { header: 1 });
  const col = rmr[0].indexOf('RMR');
  const cell = wb.Sheets.RMR[XLSX.utils.encode_cell({ r: 1, c: col })];
  assert.ok(cell.f && /SUM/.test(cell.f), JSON.stringify(cell));
  const smr = XLSX.utils.sheet_to_json(wb.Sheets.SMR, { header: 1 });
  const sc = wb.Sheets.SMR[XLSX.utils.encode_cell({ r: 1, c: smr[0].indexOf('SMR') })];
  assert.ok(sc.f, 'SMR is a formula');
  const rb = wb.Sheets.SMR[XLSX.utils.encode_cell({ r: 1, c: smr[0].indexOf('RMRb') })];
  assert.ok(rb.f && /RMR!/.test(rb.f), 'RMRb links to RMR sheet');
});
test('every rating table is in Tabel_Rating with its source', () => {
  const rows = XLSX.utils.sheet_to_json(wb.Sheets.Tabel_Rating, { header: 1 });
  const flat = rows.map((r) => r.join('|')).join('\n');
  for (const t of ALL_TABLES) {
    assert.ok(flat.includes(t.key), t.key);
    assert.ok(flat.includes(t.source.slice(0, 30)), `${t.key} source`);
  }
});
test('conclusion text numbers each section', () => {
  const t = conclusionText(session, results);
  assert.match(t, /ST-01/);
  assert.match(t, /A\.1 /);
  assert.match(t, /D\.1 /);
});
test('export zip carries analysis sheets and kesimpulan.txt when results are given', async () => {
  const { buildZip } = await import('../js/export.js');
  const zip = await JSZip.loadAsync(await buildZip(session, { get: async () => null, getAnnotated: async () => null, results }, 'uint8array'));
  assert.ok(zip.file('kesimpulan.txt'));
  const x = XLSX.read(await zip.file('data.xlsx').async('uint8array'));
  assert.ok(x.SheetNames.includes('SMR') && x.SheetNames.includes('Stasiun'));
});
