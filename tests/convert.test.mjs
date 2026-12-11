import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/convert.js';
import { hoekBrown } from '../js/hoekbrown.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('triaxial fit recovers sigma-ci and mi from exact Hoek-Brown data', () => {
  const sci = 50, mi = 12;
  const pts = [0, 2, 5, 10, 15].map((s3) => ({ s3, s1: s3 + sci * Math.sqrt((mi * s3) / sci + 1) }));
  const r = C.triaxialFit(pts);
  near(r.hb.sigci, 50, 1e-9, 'sigci'); near(r.hb.mi, 12, 1e-9, 'mi'); near(r.hb.r2, 1, 1e-12);
});
test('triaxial fit recovers c and phi from exact Mohr-Coulomb data', () => {
  const c = 3, phi = 35, R = Math.PI / 180;
  const k = (1 + Math.sin(phi * R)) / (1 - Math.sin(phi * R)), b = (2 * c * Math.cos(phi * R)) / (1 - Math.sin(phi * R));
  const r = C.triaxialFit([0, 3, 6, 9].map((s3) => ({ s3, s1: k * s3 + b })));
  near(r.mc.c, 3, 1e-9, 'c'); near(r.mc.phi, 35, 1e-9, 'phi');
});
test('triaxial fit needs at least 3 points with distinct confinement', () => {
  assert.throws(() => C.triaxialFit([{ s3: 0, s1: 20 }, { s3: 0, s1: 22 }, { s3: 5, s1: 40 }].slice(0, 2)), /minimal 3/);
});
test('Mohr-Coulomb to UCS and back', () => {
  const u = C.mcToUcs(2, 30);
  near(u, 2 * 2 * Math.cos(Math.PI / 6) / (1 - 0.5), 1e-12);
  near(C.cFromUcs(u, 30), 2, 1e-12);
});
test('Hoek-Brown to equivalent Mohr-Coulomb matches a least-squares line over the same stress range', () => {
  const inp = { sigci: 30, gsi: 50, mi: 10, D: 0.7, gamma: 25, H: 30 };
  const r = C.hbToMc(inp);
  const { mb, s, a } = hoekBrown(inp);
  const st = -(s * inp.sigci) / mb;
  const xs = [], ys = [];
  for (let i = 0; i <= 4000; i++) { const s3 = st + ((r.sigma3max - st) * i) / 4000; xs.push(s3); ys.push(s3 + inp.sigci * (mb * s3 / inp.sigci + s) ** a); }
  const n = xs.length, mx = xs.reduce((p, q) => p + q) / n, my = ys.reduce((p, q) => p + q) / n;
  const k = xs.reduce((p, x, i) => p + (x - mx) * (ys[i] - my), 0) / xs.reduce((p, x) => p + (x - mx) ** 2, 0);
  const b = my - k * mx;
  const phi = Math.asin((k - 1) / (k + 1)) * 180 / Math.PI;
  const c = b * (1 - Math.sin(phi * Math.PI / 180)) / (2 * Math.cos(phi * Math.PI / 180));
  near(r.phi, phi, 0.3, 'phi'); near(r.c, c, 0.01 * c + 1e-3, 'c');
  assert.ok(r.sigcm > 0 && r.sigma3max > 0);
});
test('Hoek-Diederichs modulus, simplified and with Ei', () => {
  near(C.ermHD({ gsi: 50, D: 0 }), 100000 / (1 + Math.exp(25 / 11)), 1e-9);
  near(C.ermHD({ gsi: 50, D: 0, ei: 20000 }), 20000 * (0.02 + 1 / (1 + Math.exp(10 / 11))), 1e-9);
});
test('point load size correction and UCS', () => {
  const r = C.pliToUcs({ is: 2, de: 54, k: 24 });
  near(r.is50, 2 * (54 / 50) ** 0.45, 1e-12);
  near(r.ucs, 24 * r.is50, 1e-12);
});
test('Schmidt hammer correlations', () => {
  const r = C.schmidtToUcs(40);
  near(r.find((x) => x.key === 'katz').ucs, 2.21 * Math.exp(0.07 * 40), 1e-9);
  near(r.find((x) => x.key === 'aydin').ucs, 1.45 * Math.exp(0.07 * 40), 1e-9);
});
test('units', () => {
  near(C.toMPa(1, 'kgcm2'), 0.0980665, 1e-12);
  near(C.fromMPa(1, 'kPa'), 1000, 1e-12);
  near(C.fromMPa(C.toMPa(100, 'psi'), 'psi'), 100, 1e-9);
  near(C.unitWeight(2.5), 24.516625, 1e-9);
});
