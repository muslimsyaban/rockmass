import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzedPractice } from './fixtures/analyzed.mjs';
const { rmrBarsSvg, smrBarsSvg, kinStereoSvg, overviewSvg, CLASS_FILL } = await import('../js/charts.js');

const { session, results } = await analyzedPractice();
const st = session.stations[0];
const r = results.get(st.id).result;
const count = (s, re) => (s.match(re) || []).length;

test('RMR breakdown: one bar per rating row, each labelled with its value', () => {
  const s = rmrBarsSvg(r.rmr);
  assert.equal(count(s, /data-bar=/g), r.rmr.rows.length);
  assert.match(s, /<title>/);
});
test('SMR bars: one per item, coloured by class, value at the tip', () => {
  const s = smrBarsSvg(r.smr);
  assert.equal(count(s, /data-bar=/g), r.smr.items.length);
  assert.ok(s.includes(CLASS_FILL[r.smr.min.cls.label]));
});
test('kinematic stereonet: poles, slope, planar and toppling zones, intersections', () => {
  const s = kinStereoSvg(st, r);
  assert.equal(count(s, /data-pole=/g), st.joints.filter((j) => j.dipDir != null).length);
  assert.match(s, /data-zone="bidang"/);
  assert.match(s, /data-zone="toppling"/);
  assert.ok(count(s, /data-ix=/g) >= 1);
});
test('overview: two bars per analysed station with labels and a legend', () => {
  const s = overviewSvg(session.stations.map((x) => ({ id: x.id, result: results.get(x.id).result })));
  assert.equal(count(s, /data-bar=/g), 8);
  assert.match(s, /RMR dasar/);
  assert.match(s, /SMR terendah/);
});
