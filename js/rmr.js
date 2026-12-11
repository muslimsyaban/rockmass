// Basic RMR (Bieniawski 1989), without orientation adjustment. Each rating row carries its table and source.
import * as RT from './rating.js';

const COND = [
  ['spacing', 'Spasi', RT.RMR_SPACING], ['persistence', 'Persistensi', RT.RMR_PERSISTENCE],
  ['aperture', 'Bukaan', RT.RMR_APERTURE], ['roughness', 'Kekasaran', RT.RMR_ROUGHNESS],
  ['infilling', 'Isian', RT.RMR_INFILLING], ['weathering', 'Pelapukan', RT.RMR_WEATHERING],
];
const row = (param, input, table, rating, assumed = false, note = '') =>
  ({ param, input, rating, table: table.key, source: table.source, assumed, note });

export function rmrBasic(station, critical) {
  const missing = [], rows = [];

  let ucs = station.ucs?.value, ucsAssumed = station.ucs?.source === 'literatur', ucsNote = station.ucs?.source || '';
  // Spec 8.2 order: lab/estimate, then field strength class, then literature.
  if ((ucs == null || ucsAssumed) && station.strength) {
    ucs = RT.rateId(RT.STRENGTH_MID, station.strength)?.rating; ucsAssumed = true; ucsNote = `titik tengah kelas ${station.strength}`;
  }
  if (ucs == null) missing.push('UCS atau kelas kekuatan');
  else rows.push(row('UCS', ucs, RT.RMR_UCS, RT.rate(RT.RMR_UCS, ucs).rating, ucsAssumed, ucsNote));

  let rqd = station.rqd, rqdAssumed = false, rqdNote = '';
  if (rqd == null && station.jv != null) {
    rqd = Math.min(100, Math.max(0, 110 - 2.5 * station.jv)); rqdAssumed = true; rqdNote = 'Palmström: RQD = 110 - 2.5 Jv';
  }
  if (rqd == null) missing.push('RQD atau Jv');
  else rows.push(row('RQD', rqd, RT.RMR_RQD, RT.rate(RT.RMR_RQD, rqd).rating, rqdAssumed, rqdNote));

  for (const [f, label, table] of COND) {
    const r = critical && RT.rateId(table, critical[f]);
    if (!r) missing.push(`${label} set ${critical?.name ?? '?'}`);
    else rows.push(row(label, r.row.label, table, r.rating, false, `set ${critical.name}`));
  }

  const w = RT.rateId(RT.RMR_WATER, station.water);
  if (!w) missing.push('Air tanah');
  else rows.push(row('Air tanah', w.row.label, RT.RMR_WATER, w.rating));

  if (missing.length) return { ok: false, missing };
  const value = rows.reduce((s, r) => s + r.rating, 0);
  return { ok: true, value, cls: RT.rate(RT.RMR_CLASS, value).row, rows };
}

const condScore = (s) => COND.slice(1).reduce((t, [f, , table]) => t + (RT.rateId(table, s[f])?.rating ?? 99), 0);

// Critical set: lowest single-set SMR; without SMR, the set with the worst joint condition.
export function criticalForRmr(sums, smr) {
  const single = smr?.items?.filter((i) => i.mode !== 'baji') ?? [];
  if (single.length) {
    const low = single.reduce((a, b) => (b.value < a.value ? b : a));
    const set = sums.find((s) => s.name === low.name);
    if (set) return { set, basis: 'smr' };
  }
  if (!sums.length) return { set: null, basis: null };
  return { set: sums.reduce((a, b) => (condScore(b) < condScore(a) ? b : a)), basis: 'kondisi' };
}
