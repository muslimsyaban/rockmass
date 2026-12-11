// Laboratory and field test conversions. Stresses in MPa, angles in degrees.
import { hoekBrown } from './hoekbrown.js';

const R = Math.PI / 180;

function linfit(xs, ys) {
  const n = xs.length, mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
  const sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0), sxy = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0);
  const slope = sxy / sxx, icpt = my - slope * mx;
  const ssr = ys.reduce((a, y, i) => a + (y - (icpt + slope * xs[i])) ** 2, 0), sst = ys.reduce((a, y) => a + (y - my) ** 2, 0);
  return { slope, icpt, r2: sst ? 1 - ssr / sst : 1 };
}

// Triaxial results -> intact Hoek-Brown (Hoek & Brown 1980; Hoek 2007: y = (s1 - s3)^2 = mi·sci·s3 + sci^2)
// and Mohr-Coulomb (s1 = k·s3 + b).
export function triaxialFit(points) {
  const p = points.filter((x) => Number.isFinite(x.s3) && Number.isFinite(x.s1));
  if (p.length < 3 || new Set(p.map((x) => x.s3)).size < 2) throw new Error('Butuh minimal 3 titik uji dengan σ3 berbeda');
  const hb = linfit(p.map((x) => x.s3), p.map((x) => (x.s1 - x.s3) ** 2));
  const sigci = Math.sqrt(hb.icpt);
  const mc = linfit(p.map((x) => x.s3), p.map((x) => x.s1));
  const sinp = (mc.slope - 1) / (mc.slope + 1);
  const phi = Math.asin(sinp) / R;
  return {
    hb: { sigci, mi: hb.slope / sigci, r2: hb.r2, valid: hb.icpt > 0 },
    mc: { c: (mc.icpt * (1 - sinp)) / (2 * Math.cos(phi * R)), phi, r2: mc.r2, valid: mc.slope > 1 },
  };
}

export const mcToUcs = (c, phi) => (2 * c * Math.cos(phi * R)) / (1 - Math.sin(phi * R));
export const cFromUcs = (ucs, phi) => (ucs * (1 - Math.sin(phi * R))) / (2 * Math.cos(phi * R));

// Equivalent Mohr-Coulomb for slopes (Hoek, Carranza-Torres & Corkum 2002). gamma in kN/m3, H in m.
export function hbToMc({ sigci, gsi, mi, D, gamma, H }) {
  const { mb, s, a } = hoekBrown({ gsi, mi, D });
  const sigcm = (sigci * (mb + 4 * s - a * (mb - 8 * s)) * (mb / 4 + s) ** (a - 1)) / (2 * (1 + a) * (2 + a));
  const sigma3max = 0.72 * sigcm * (sigcm / ((gamma * H) / 1000)) ** -0.91;
  const s3n = sigma3max / sigci;
  const t = 6 * a * mb * (s + mb * s3n) ** (a - 1);
  const phi = Math.asin(t / (2 * (1 + a) * (2 + a) + t)) / R;
  const c = (sigci * ((1 + 2 * a) * s + (1 - a) * mb * s3n) * (s + mb * s3n) ** (a - 1))
    / ((1 + a) * (2 + a) * Math.sqrt(1 + t / ((1 + a) * (2 + a))));
  return { mb, s, a, sigcm, sigc: sigci * s ** a, sigt: -(s * sigci) / mb, sigma3max, c, phi };
}

// Rock mass modulus (Hoek & Diederichs 2006), MPa. With Ei: generalised equation; without: simplified.
export function ermHD({ gsi, D, ei }) {
  return ei ? ei * (0.02 + (1 - D / 2) / (1 + Math.exp((60 + 15 * D - gsi) / 11)))
    : 100000 * ((1 - D / 2) / (1 + Math.exp((75 + 25 * D - gsi) / 11)));
}

// Point load (ISRM 1985): Is50 = (De/50)^0.45 · Is; UCS = K · Is50.
export function pliToUcs({ is, de = 50, k = 24 }) {
  const is50 = (de / 50) ** 0.45 * is;
  return { is50, ucs: k * is50 };
}

export const SCHMIDT = [
  { key: 'katz', label: 'Katz dkk. (2000)', f: (r) => 2.21 * Math.exp(0.07 * r), note: 'kapur, gamping, marmer, granit' },
  { key: 'aydin', label: 'Aydin & Basu (2005)', f: (r) => 1.45 * Math.exp(0.07 * r), note: 'granit' },
];
export const schmidtToUcs = (r) => SCHMIDT.map((x) => ({ key: x.key, label: x.label, note: x.note, ucs: x.f(r) }));

const UNIT = { MPa: 1, kPa: 0.001, kgcm2: 0.0980665, psi: 0.00689476, ton_m2: 0.00980665 };
export const toMPa = (v, u) => v * UNIT[u];
export const fromMPa = (v, u) => v / UNIT[u];
export const unitWeight = (density) => density * 9.80665; // g/cm3 -> kN/m3
