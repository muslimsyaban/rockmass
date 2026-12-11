import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseOrientation, formatOrientation } from '../js/orientation.js';

test('dipdir input passes through', () => {
  assert.deepEqual(parseOrientation('dipdir', '245', '62'), { ok: true, dipDir: 245, dip: 62 });
});
test('strike RHR converts to dip direction', () => {
  assert.equal(parseOrientation('strike', '155', '62').dipDir, 245);
  assert.equal(parseOrientation('strike', '300', '40').dipDir, 30);
});
test('360 normalizes to 0', () => {
  assert.equal(parseOrientation('dipdir', '360', '10').dipDir, 0);
  assert.equal(parseOrientation('strike', '270', '10').dipDir, 0);
});
test('comma decimal accepted', () => {
  assert.equal(parseOrientation('dipdir', '245', '62,5').dip, 62.5);
});
test('out of range or junk rejected with message', () => {
  for (const [a, b] of [['361', '10'], ['245', '91'], ['abc', '10'], ['', '10'], ['245', ''], ['-1', '10'], ['245', '-5']]) {
    const r = parseOrientation('dipdir', a, b);
    assert.equal(r.ok, false, `${a}/${b}`);
    assert.match(r.error, /\S/);
  }
});
test('dip 0 and 90 accepted', () => {
  assert.equal(parseOrientation('dipdir', '10', '0').ok, true);
  assert.equal(parseOrientation('dipdir', '10', '90').ok, true);
});
test('strike round trip', () => {
  for (const d of [0, 45, 90, 179, 245, 359]) {
    const [s] = formatOrientation(d, 50, 'strike').split('/');
    assert.equal(parseOrientation('strike', s, 50).dipDir, d);
  }
});
test('format pads azimuth', () => {
  assert.equal(formatOrientation(45, 30, 'dipdir'), '045/30');
  assert.equal(formatOrientation(245, 62, 'strike'), '155/62');
});
test('format pads decimals and never shows 360', () => {
  assert.equal(formatOrientation(45.5, 30, 'dipdir'), '045.5/30');
  assert.equal(formatOrientation(359.96, 30, 'dipdir'), '000/30');
  assert.equal(formatOrientation(5, 30, 'dipdir'), '005/30');
});
