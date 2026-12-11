// Q = (RQD/Jn)·(Jr/Ja)·(Jw/SRF) (Barton et al. 1974; NGI 2015).
import * as RT from './rating.js';
import { JR, JA } from './tables.js';

const SRC = RT.Q_CLASS.source;
const val = (list, id) => list.find((o) => o.id === id)?.value;

export function jnFor(sets, random) {
  if (sets === 0) return 1;
  if (sets >= 4) return 15;
  return [null, [2, 3], [4, 6], [9, 12]][sets][random > 0 ? 1 : 0];
}

export function qValue(station, sums, randomCount, srf) {
  const missing = [];
  let rqd = station.rqd, rqdNote = '', rqdAssumed = false;
  if (rqd == null && station.jv != null) { rqd = Math.min(100, Math.max(0, 110 - 2.5 * station.jv)); rqdAssumed = true; rqdNote = 'dari Jv'; }
  if (rqd == null) missing.push('RQD atau Jv');
  // A fault is not a joint set (Barton treats faults through SRF); bedding is.
  const nSets = sums.filter((s) => s.planeType !== 'sesar').length;
  const jn = jnFor(nSets, randomCount);
  const withJ = sums.filter((s) => val(JR, s.jr) != null && val(JA, s.ja) != null);
  const crit = withJ.length ? withJ.reduce((a, b) => (val(JR, b.jr) / val(JA, b.ja) < val(JR, a.jr) / val(JA, a.ja) ? b : a)) : null;
  if (!crit) missing.push('Jr dan Ja');
  const jw = RT.rateId(RT.Q_JW, station.water);
  if (!jw) missing.push('Air tanah');
  if (missing.length) return { ok: false, missing };
  const rqdUsed = Math.max(10, rqd);
  const jr = val(JR, crit.jr), ja = val(JA, crit.ja);
  const value = (rqdUsed / jn) * (jr / ja) * (jw.rating / srf);
  return {
    ok: true, value, cls: RT.rate(RT.Q_CLASS, value).row,
    rows: [
      { param: 'RQD', input: rqd, rating: rqdUsed, source: SRC, assumed: rqdAssumed, note: rqd < 10 ? 'RQD < 10 dipakai 10' : rqdNote },
      { param: 'Jn', input: `${nSets} set${randomCount ? ' + acak' : ''}`, rating: jn, source: `${SRC}, Tabel Jn`, assumed: false, note: '' },
      { param: 'Jr/Ja', input: `${crit.jr}/${crit.ja}`, rating: jr / ja, source: `${SRC}, Tabel Jr dan Ja`, assumed: false, note: `set ${crit.name}` },
      { param: 'Jw', input: station.water, rating: jw.rating, source: RT.Q_JW.source, assumed: true, note: 'pemetaan dari kondisi air' },
      { param: 'SRF', input: srf, rating: srf, source: `${SRC}, Tabel SRF`, assumed: true, note: '2.5 = tegangan rendah dekat permukaan (default)' },
    ],
  };
}
