import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kinematics } from '../js/kinematic.js';

const S = (name, dipDir, dip) => ({ name, dipDir, dip, planeType: 'kekar' });
const pot = (items, kind) => items.filter((i) => i.kind === kind && i.potential);

test('planar: set 247/38 under slope 250/55 slides; dip below friction does not', () => {
  const st = { slopeDipDir: 250, slopeDip: 55 };
  assert.equal(pot(kinematics(st, [S('J1', 247, 38)], {}), 'bidang').length, 1);
  assert.equal(pot(kinematics(st, [S('J1', 247, 25)], {}), 'bidang').length, 0);
  assert.match(pot(kinematics(st, [S('J1', 247, 38)], {}), 'bidang')[0].reason, /38/);
});
test('planar across north: slope 355, set 008/40', () => {
  assert.equal(pot(kinematics({ slopeDipDir: 355, slopeDip: 60 }, [S('J1', 8, 40)], {}), 'bidang').length, 1);
});
test('wedge: 032/55 and 115/58 under slope 070/60', () => {
  const k = pot(kinematics({ slopeDipDir: 70, slopeDip: 60 }, [S('J1', 32, 55), S('J2', 115, 58)], {}), 'baji');
  assert.equal(k.length, 1);
  assert.deepEqual(k[0].sets, ['J1', 'J2']);
});
test('flexural toppling: 342/77 under slope 160/45 (77 >= 90-45+30)', () => {
  const st = { slopeDipDir: 160, slopeDip: 45 };
  assert.equal(pot(kinematics(st, [S('J3', 342, 77)], {}), 'toppling lentur').length, 1);
  assert.equal(pot(kinematics(st, [S('J3', 342, 70)], {}), 'toppling lentur').length, 0);
});
test('direct toppling: steep intersection plunging into the slope', () => {
  const k = pot(kinematics({ slopeDipDir: 90, slopeDip: 70 }, [S('A', 300, 85), S('B', 240, 85)], {}), 'toppling langsung');
  assert.equal(k.length, 1);
});
test('friction angle and lateral limit are parameters', () => {
  const st = { slopeDipDir: 250, slopeDip: 55 };
  assert.equal(pot(kinematics(st, [S('J1', 247, 38)], { phi: 40 }), 'bidang').length, 0);
  assert.equal(pot(kinematics(st, [S('J1', 225, 38)], { lateral: 30 }), 'bidang').length, 1);
  assert.equal(pot(kinematics(st, [S('J1', 225, 38)], {}), 'bidang').length, 0);
});
test('no slope orientation gives no items', () => {
  assert.deepEqual(kinematics({ slopeDipDir: null, slopeDip: null }, [S('J1', 247, 38)], {}), []);
});
