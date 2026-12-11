// One summary per applied set: axial mean orientation, and the most frequent class of each field.
import { toPole, fromPole, meanPole } from './structure.js';
import * as RT from './rating.js';
import { JR, JA } from './tables.js';

const rid = (t) => (id) => RT.rateId(t, id)?.rating ?? 0;
// Higher score = worse class, used to break ties.
const WORSE = {
  spacing: (id) => -rid(RT.RMR_SPACING)(id), persistence: (id) => -rid(RT.RMR_PERSISTENCE)(id),
  aperture: (id) => -rid(RT.RMR_APERTURE)(id), roughness: (id) => -rid(RT.RMR_ROUGHNESS)(id),
  infilling: (id) => -rid(RT.RMR_INFILLING)(id), weathering: (id) => -rid(RT.RMR_WEATHERING)(id),
  water: (id) => -rid(RT.RMR_WATER)(id),
  jr: (id) => -(JR.find((o) => o.id === id)?.value ?? 0), ja: (id) => JA.find((o) => o.id === id)?.value ?? 0,
};

function mode(values, worse) {
  const n = new Map();
  for (const v of values) if (v != null && v !== '') n.set(v, (n.get(v) || 0) + 1);
  let best = null;
  for (const [v, c] of n) if (!best || c > best.c || (c === best.c && worse(v) > worse(best.v))) best = { v, c };
  return best?.v ?? null;
}

export function setSummaries(station) {
  const groups = new Map();
  for (const j of station.joints) if (j.set) (groups.get(j.set) || groups.set(j.set, []).get(j.set)).push(j);
  return [...groups].map(([name, js]) => {
    const oriented = js.filter((j) => j.dipDir != null && j.dip != null);
    const vs = oriented.map((j) => toPole(j.dipDir, j.dip));
    const o = vs.length ? fromPole(meanPole(vs, vs[0])) : { dipDir: null, dip: null };
    const s = { name, planeType: mode(js.map((j) => j.planeType), () => 0) || 'kekar', count: js.length, ...o, jointIds: js.map((j) => j.id) };
    for (const f of Object.keys(WORSE)) s[f] = mode(js.map((j) => j[f]), WORSE[f]);
    return s;
  });
}
