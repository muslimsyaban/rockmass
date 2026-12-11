// Markland-type kinematic checks (Hoek & Bray 1981; Goodman & Bray 1976; Hudson & Harrison 1997; Wyllie & Mah 2004).
import { intersection } from './structure.js';
import { angleDiff } from './smr.js';

const R = Math.PI / 180;
const f = (x) => Math.round(x);

export function kinematics(station, sums, { phi = 30, lateral = 20 } = {}) {
  const { slopeDipDir: as, slopeDip: bs } = station;
  if (as == null || bs == null) return [];
  const sets = sums.filter((s) => s.dipDir != null && s.dip != null);
  const out = [];

  for (const s of sets) {
    const dA = angleDiff(s.dipDir, as);
    const planar = dA <= lateral && s.dip > phi && s.dip < bs;
    out.push({ kind: 'bidang', sets: [s.name], dir: s.dipDir, ang: s.dip, potential: planar,
      reason: `selisih arah ${f(dA)}° (batas ${lateral}°), dip ${f(s.dip)}° ${planar ? 'di antara' : 'tidak di antara'} φ ${phi}° dan dip lereng ${f(bs)}°` });

    const dT = angleDiff(s.dipDir, (as + 180) % 360);
    const need = 90 - bs + phi;
    const flex = dT <= lateral && s.dip >= need;
    out.push({ kind: 'toppling lentur', sets: [s.name], dir: s.dipDir, ang: s.dip, potential: flex,
      reason: `berlawanan arah lereng selisih ${f(dT)}° (batas ${lateral}°), dip ${f(s.dip)}° ${flex ? '≥' : '<'} 90 - ${f(bs)} + ${phi} = ${f(need)}°` });
  }

  for (let i = 0; i < sets.length; i++) for (let k = i + 1; k < sets.length; k++) {
    const x = intersection(sets[i], sets[k]);
    if (!x) continue;
    const names = [sets[i].name, sets[k].name];
    const cosd = Math.cos((x.trend - as) * R);
    const apparent = cosd > 0 ? Math.atan(Math.tan(bs * R) * cosd) / R : 0;
    const wedge = cosd > 0 && x.plunge > phi && x.plunge < apparent;
    out.push({ kind: 'baji', sets: names, dir: x.trend, ang: x.plunge, potential: wedge,
      reason: `garis potong ${f(x.trend)}/${f(x.plunge)}, plunge ${wedge ? 'di antara' : 'tidak di antara'} φ ${phi}° dan dip semu lereng ${f(apparent)}°` });

    // shortcut: oblique toppling zone and base-plane check of Hudson & Harrison are not evaluated, add when needed.
    const into = angleDiff(x.trend, (as + 180) % 360);
    const direct = into <= lateral && x.plunge >= 90 - bs;
    out.push({ kind: 'toppling langsung', sets: names, dir: x.trend, ang: x.plunge, potential: direct,
      reason: `garis potong ${f(x.trend)}/${f(x.plunge)} menunjam ke dalam lereng (selisih ${f(into)}°), plunge ${direct ? '≥' : '<'} 90 - ${f(bs)} = ${f(90 - bs)}°; bidang dasar perlu dicek di lapangan` });
  }
  return out;
}
