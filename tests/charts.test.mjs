import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roseSvg, stereoSvg, stationChartSvg } from '../js/charts.js';

const st = {
  id: 'ST-01', slopeDipDir: 250, slopeDip: 55,
  joints: [
    { id: 'a', no: 'K1', set: 'J1', dipDir: 245, dip: 62, planeType: 'kekar' },
    { id: 'b', no: 'K2', set: '', dipDir: 130, dip: 78, planeType: 'kekar' },
    { id: 'c', no: 'K3', set: '', dipDir: null, dip: null, planeType: 'kekar' },
  ],
};
const count = (s, re) => (s.match(re) || []).length;

test('stereonet plots one pole per measured joint and the slope plane', () => {
  const s = stereoSvg(st);
  assert.match(s, /^<svg/);
  assert.equal(count(s, /data-pole=/g), 2);
  assert.equal(count(s, /data-slope=/g), 1);
});
test('rose draws a petal on both ends of each used strike axis', () => {
  assert.equal(count(roseSvg(st), /data-petal=/g), 4);
});
test('combined chart names the station and joint count', () => {
  const s = stationChartSvg(st);
  assert.match(s, /ST-01/);
  assert.match(s, /n = 2/);
});
