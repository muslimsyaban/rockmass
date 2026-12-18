import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../js/tables.js';
import { newSession, addStation, addJoint, setUcs, autoLiteratureUcs, removeStation, removeJoint } from '../js/model.js';

test('station ids increment', () => {
  const s = newSession();
  assert.equal(addStation(s, { pit: 'Utara' }).id, 'ST-01');
  assert.equal(addStation(s, { pit: 'Utara' }).id, 'ST-02');
  assert.equal(s.stations.length, 2);
  assert.equal(s.exported, false);
});
test('station id does not collide after removal', () => {
  const s = newSession();
  addStation(s, {}); const b = addStation(s, {});
  removeStation(s, 'ST-01');
  assert.notEqual(addStation(s, {}).id, b.id);
});
test('joints numbered K1, K2 with set left empty', () => {
  const st = addStation(newSession(), {});
  const a = addJoint(st), b = addJoint(st);
  assert.deepEqual([a.no, b.no], ['K1', 'K2']);
  assert.equal(a.set, '');
});
test('copy joint copies properties but not id or orientation', () => {
  const st = addStation(newSession(), {});
  const j1 = addJoint(st);
  Object.assign(j1, { spacing: 'S3', infilling: 'clay', dipDir: 245, dip: 62 });
  const j2 = addJoint(st, j1.id);
  assert.equal(j2.spacing, 'S3');
  assert.equal(j2.infilling, 'clay');
  assert.equal(j2.no, 'K2');
  assert.equal(j2.dipDir, null);
  assert.notEqual(j2.id, j1.id);
});
test('literature UCS never overwrites user value', () => {
  const st = addStation(newSession(), {});
  st.litho = 'batupasir';
  autoLiteratureUcs(st);
  assert.equal(st.ucs.source, 'literatur');
  setUcs(st, 12, 'lab');
  autoLiteratureUcs(st);
  assert.deepEqual(st.ucs, { value: 12, source: 'lab' });
  setUcs(st, 3, 'estimasi');
  assert.equal(st.ucs.source, 'lab', 'estimate does not override lab');
});
test('literature UCS skipped for lithology without source', () => {
  const st = addStation(newSession(), {});
  st.litho = 'batubara';
  autoLiteratureUcs(st);
  assert.equal(st.ucs.value, null);
});
test('removeJoint drops photo lines of that joint', () => {
  const st = addStation(newSession(), {});
  const j1 = addJoint(st), j2 = addJoint(st);
  st.photos.push({ id: 'P1', blobKey: 'k', lines: [{ id: 'L1', jointId: j1.id, points: [] }, { id: 'L2', jointId: j2.id, points: [] }] });
  removeJoint(st, j1.id);
  assert.deepEqual(st.photos[0].lines.map((l) => l.id), ['L2']);
  assert.equal(st.joints.length, 1);
});
test('option lists have unique ids and sources exist', () => {
  for (const [name, list] of Object.entries(T)) {
    if (!Array.isArray(list) || name === 'SOURCES' || name === 'LITHO_UCS') continue;
    const ids = list.map((o) => o.id);
    assert.equal(new Set(ids).size, ids.length, name);
  }
  assert.ok(T.SOURCES.length >= 5);
  for (const l of T.LITHO_UCS) assert.ok(l.source && l.ucsMPa > 0, l.litho);
});
test('strength classes match ISRM', () => {
  const r = Object.fromEntries(T.STRENGTH.map((s) => [s.id, [s.min, s.max]]));
  assert.deepEqual(r, { R0: [0.25, 1], R1: [1, 5], R2: [5, 25], R3: [25, 50], R4: [50, 100], R5: [100, 250], R6: [250, null] });
});
test('next joint number is highest K + 1, never duplicates', () => {
  const st = addStation(newSession(), {});
  const k1 = addJoint(st); addJoint(st);
  removeJoint(st, k1.id);
  assert.equal(addJoint(st).no, 'K3');
});

test('a copied joint does not keep the sensor source of its blank orientation', () => {
  const s = newSession(); const st = addStation(s);
  const a = addJoint(st); Object.assign(a, { dipDir: 10, dip: 20, src: 'sensor' });
  assert.equal(addJoint(st, a.id).src, null);
});
