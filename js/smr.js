// SMR = RMRb + F1·F2·F3 + F4 (Romana 1985), per set (planar and toppling) and per set pair (wedge, Anbalagan et al. 1992).
import * as RT from './rating.js';
import { intersection } from './structure.js';

export const angleDiff = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
const r2 = (x) => Math.round(x * 100) / 100;

function item(rmrb, name, mode, aj, bj, st, F4) {
  const toppling = mode === 'toppling';
  const A = toppling ? angleDiff(aj, (st.slopeDipDir + 180) % 360) : angleDiff(aj, st.slopeDipDir);
  const F1 = RT.rate(RT.SMR_F1, A).rating;
  const F2 = toppling ? 1 : RT.rate(RT.SMR_F2, bj).rating;
  const C = toppling ? bj + st.slopeDip : bj - st.slopeDip;
  const F3 = RT.rate(toppling ? RT.SMR_F3_TOPPLE : RT.SMR_F3_PLANAR, C).rating;
  const value = rmrb + F1 * F2 * F3 + F4; // unrounded so the Excel formula reproduces it exactly
  const src = (t) => t.source;
  return {
    name, mode, aj, bj, A, C, F1, F2, F3, F4, value, cls: RT.rate(RT.SMR_CLASS, value).row,
    rows: [
      { param: 'F1', input: `A = ${r2(A)}°`, rating: F1, table: 'SMR_F1', source: src(RT.SMR_F1) },
      { param: 'F2', input: toppling ? 'toppling' : `B = ${r2(bj)}°`, rating: F2, table: 'SMR_F2', source: src(RT.SMR_F2) },
      { param: 'F3', input: `C = ${r2(C)}°`, rating: F3, table: toppling ? 'SMR_F3_TOPPLE' : 'SMR_F3_PLANAR', source: src(toppling ? RT.SMR_F3_TOPPLE : RT.SMR_F3_PLANAR) },
      { param: 'F4', input: st.excavation, rating: F4, table: 'SMR_F4', source: src(RT.SMR_F4) },
    ],
  };
}

export function smrAll(rmrb, station, sums) {
  const missing = [];
  if (station.slopeDipDir == null || station.slopeDip == null) missing.push('Orientasi lereng');
  const f4 = RT.rateId(RT.SMR_F4, station.excavation);
  if (!f4) missing.push('Metode penggalian');
  if (missing.length) return { items: [], min: null, missing };
  const sets = sums.filter((s) => s.dipDir != null && s.dip != null);
  const items = [];
  for (const s of sets) {
    // Geometry decides the mode: dipping out of the face -> planar, into the face -> toppling.
    const mode = angleDiff(s.dipDir, station.slopeDipDir) <= 90 ? 'bidang' : 'toppling';
    items.push(item(rmrb, s.name, mode, s.dipDir, s.dip, station, f4.rating));
  }
  for (let i = 0; i < sets.length; i++) for (let k = i + 1; k < sets.length; k++) {
    const x = intersection(sets[i], sets[k]);
    if (x) items.push(item(rmrb, `${sets[i].name} x ${sets[k].name}`, 'baji', x.trend, x.plunge, station, f4.rating));
  }
  const min = items.length ? items.reduce((a, b) => (b.value < a.value ? b : a)) : null;
  return { items, min, missing };
}
