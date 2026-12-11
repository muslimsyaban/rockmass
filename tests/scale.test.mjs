import { test } from 'node:test';
import assert from 'node:assert/strict';
const { classScaleSvg, gsiChartSvg, triaxialSvg } = await import('../js/charts.js');
const count = (s, re) => (s.match(re) || []).length;

test('RMR scale: five class bands and a marker at the value', () => {
  const s = classScaleSvg('rmr', 51);
  assert.equal(count(s, /data-band=/g), 5);
  assert.match(s, /data-marker="51"/);
  assert.match(s, /III/);
});
test('SMR scale clamps the marker into 0-100 but shows the real value', () => {
  const s = classScaleSvg('smr', -5.1);
  assert.match(s, /data-marker="-5.1"/);
});
test('Q scale is logarithmic with nine classes', () => {
  const s = classScaleSvg('q', 1.24);
  assert.equal(count(s, /data-band=/g), 9);
  assert.match(s, /data-marker="1.24"/);
});
test('GSI chart highlights the chosen cell and shows the value', () => {
  const s = gsiChartSvg('blocky', 'good', 55);
  assert.equal(count(s, /data-cell=/g), 30);
  assert.equal(count(s, /data-on="1"/g), 1);
  assert.match(s, /GSI 55/);
});
test('triaxial chart plots test points and both envelopes', () => {
  const s = triaxialSvg([{ s3: 0, s1: 50 }, { s3: 5, s1: 90 }, { s3: 10, s1: 115 }], { sigci: 50, mi: 12 }, { c: 10, phi: 40 });
  assert.equal(count(s, /data-pt=/g), 3);
  assert.match(s, /data-env="hb"/);
  assert.match(s, /data-env="mc"/);
});
