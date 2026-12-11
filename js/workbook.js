// Analysis sheets for data.xlsx. Ratings are live Excel formulas that look up Tabel_Rating, so the user can audit
// every number and change a rating to run their own weighting. Each formula column has a "<name>_aplikasi" twin
// holding the app's value, which the LibreOffice cross-check test compares.
import * as RT from './rating.js';
import { JR, JA } from './tables.js';

const BAR = 'Barton, N., Lien, R., Lunde, J. (1974); NGI (2015) Using the Q-system';
const EXTRA = [
  { key: 'Q_JR', title: 'Q: Jr kekasaran bidang', source: `${BAR}, Tabel Jr`, rows: JR.map((o) => ({ id: o.id, rating: o.value, label: o.label })) },
  { key: 'Q_JA', title: 'Q: Ja alterasi bidang', source: `${BAR}, Tabel Ja`, rows: JA.map((o) => ({ id: o.id, rating: o.value, label: o.label })) },
];
const STALE = 'Catatan: teks kesimpulan diubah sebelum data terakhir berubah; periksa angka terhadap sheet hitungan.';
const SECTIONS = [['temuan', 'A', 'Temuan'], ['analisis', 'B', 'Analisis'], ['potensi', 'C', 'Potensi'], ['rekomendasi', 'D', 'Rekomendasi']];

function sheet(rows) {
  // rows: arrays of plain values or { f } formula objects
  const ws = {};
  rows.forEach((row, r) => row.forEach((v, c) => {
    if (v == null || v === '') return;
    const a = XLSX.utils.encode_cell({ r, c });
    if (typeof v === 'object' && v.f) ws[a] = { t: 'n', f: v.f };
    else ws[a] = { t: typeof v === 'number' ? 'n' : typeof v === 'boolean' ? 'b' : 's', v };
  }));
  ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(0, rows.length - 1), c: Math.max(0, ...rows.map((r) => r.length - 1)) } });
  return ws;
}

function ratingSheet() {
  const rows = [['tabel', 'batas_min_atau_id', 'rating', 'keterangan', 'sumber']];
  const ref = {};
  for (const t of [...RT.ALL_TABLES, ...EXTRA]) {
    rows.push([t.key, t.title, '', '', t.source]);
    const first = rows.length + 1;
    for (const r of t.rows) rows.push([t.key, 'min' in r ? r.min : r.id ?? `${r.smin}-${r.smax}`, r.rating, r.label ?? r.desc ?? '', '']);
    const last = rows.length;
    ref[t.key] = { k: `Tabel_Rating!$B$${first}:$B$${last}`, r: `Tabel_Rating!$C$${first}:$C$${last}`, l: `Tabel_Rating!$D$${first}:$D$${last}` };
  }
  return { ws: sheet(rows), ref };
}

const col = (n) => XLSX.utils.encode_col(n);
const ang = (a, b) => `MIN(MOD(ABS(${a}-${b}),360),360-MOD(ABS(${a}-${b}),360))`;

export function addAnalysisSheets(wb, session, results) {
  const { ws: tws, ref } = ratingSheet();
  const LK = (key, x) => `LOOKUP(${x},${ref[key].k},${ref[key].r})`;
  const LL = (key, x) => `LOOKUP(${x},${ref[key].k},${ref[key].l})`;
  const ID = (key, x) => `INDEX(${ref[key].r},MATCH(${x},${ref[key].k},0))`;

  // RMR: one row per station
  const H = ['stasiun', 'set_kritis', 'dasar_set_kritis', 'UCS', 'r_UCS', 'RQD', 'r_RQD', 'spasi', 'r_spasi', 'persistensi', 'r_persistensi',
    'bukaan', 'r_bukaan', 'kekasaran', 'r_kekasaran', 'isian', 'r_isian', 'pelapukan', 'r_pelapukan', 'air', 'r_air', 'RMR', 'RMR_aplikasi',
    'kelas', 'kelas_aplikasi', 'asumsi'];
  const rmrRows = [H];
  const rmrRowOf = {};
  for (const st of session.stations) {
    const res = results.get(st.id)?.result;
    if (!res?.rmr?.ok) { rmrRows.push([st.id, '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', `data kurang: ${res?.missing?.join(', ') ?? ''}`]); continue; }
    const n = rmrRows.length + 1;
    const c = res.critical.set;
    const v = (p) => res.rmr.rows.find((x) => x.param === p).input;
    const R = (i) => `${col(i)}${n}`;
    rmrRowOf[st.id] = n;
    rmrRows.push([st.id, c.name, res.critical.basis,
      v('UCS'), { f: LK('RMR_UCS', R(3)) }, v('RQD'), { f: LK('RMR_RQD', R(5)) },
      c.spacing, { f: ID('RMR_SPACING', R(7)) }, c.persistence, { f: ID('RMR_PERSISTENCE', R(9)) },
      c.aperture, { f: ID('RMR_APERTURE', R(11)) }, c.roughness, { f: ID('RMR_ROUGHNESS', R(13)) },
      c.infilling, { f: ID('RMR_INFILLING', R(15)) }, c.weathering, { f: ID('RMR_WEATHERING', R(17)) },
      st.water, { f: ID('RMR_WATER', R(19)) },
      { f: `SUM(${R(4)},${R(6)},${R(8)},${R(10)},${R(12)},${R(14)},${R(16)},${R(18)},${R(20)})` }, res.rmr.value,
      { f: LL('RMR_CLASS', R(21)) }, res.rmr.cls.label,
      res.rmr.rows.filter((x) => x.assumed).map((x) => `${x.param}: ${x.note}`).join('; ')]);
  }

  // SMR: one row per set (worst of planar/toppling) and per wedge
  const smrRows = [['stasiun', 'nama', 'mode', 'aj', 'bj', 'as', 'bs', 'RMRb', 'metode', 'A', 'F1', 'F2', 'C', 'F3', 'F4', 'SMR', 'SMR_aplikasi', 'kelas', 'kelas_aplikasi']];
  for (const st of session.stations) {
    const res = results.get(st.id)?.result;
    if (!res?.smr?.items?.length || !rmrRowOf[st.id]) continue;
    for (const it of res.smr.items) {
      const n = smrRows.length + 1;
      const R = (i) => `${col(i)}${n}`;
      const top = `${R(2)}="toppling"`;
      smrRows.push([st.id, it.name, it.mode, it.aj, it.bj, st.slopeDipDir, st.slopeDip, { f: `RMR!$V$${rmrRowOf[st.id]}` }, st.excavation,
        { f: ang(R(3), `IF(${top},MOD(${R(5)}+180,360),${R(5)})`) },
        { f: LK('SMR_F1', R(9)) },
        { f: `IF(${top},1,${LK('SMR_F2', R(4))})` },
        { f: `IF(${top},${R(4)}+${R(6)},${R(4)}-${R(6)})` },
        { f: `IF(${top},${LK('SMR_F3_TOPPLE', R(12))},${LK('SMR_F3_PLANAR', R(12))})` },
        { f: ID('SMR_F4', R(8)) },
        { f: `${R(7)}+${R(10)}*${R(11)}*${R(13)}+${R(14)}` }, it.value,
        { f: LL('SMR_CLASS', R(15)) }, it.cls.label]);
    }
  }

  // Q
  const qRows = [['stasiun', 'RQD', 'RQD_pakai', 'jumlah_set', 'kekar_acak', 'Jn', 'Jr_id', 'Jr', 'Ja_id', 'Ja', 'air', 'Jw', 'SRF', 'Q', 'Q_aplikasi', 'kelas', 'kelas_aplikasi', 'RMR_dari_Q']];
  for (const st of session.stations) {
    const res = results.get(st.id)?.result;
    if (!res?.q?.ok) continue;
    const n = qRows.length + 1;
    const R = (i) => `${col(i)}${n}`;
    const jrRow = res.q.rows.find((x) => x.param === 'Jr/Ja');
    const [jrId, jaId] = jrRow.input.split('/');
    qRows.push([st.id, res.q.rows[0].input, { f: `MAX(10,${R(1)})` }, res.sets.length, res.random,
      { f: `IF(${R(3)}=0,1,IF(${R(3)}>=4,15,CHOOSE(${R(3)},IF(${R(4)}>0,3,2),IF(${R(4)}>0,6,4),IF(${R(4)}>0,12,9))))` },
      jrId, { f: ID('Q_JR', R(6)) }, jaId, { f: ID('Q_JA', R(8)) }, st.water, { f: ID('Q_JW', R(10)) }, res.params.srf,
      { f: `(${R(2)}/${R(5)})*(${R(7)}/${R(9)})*(${R(11)}/${R(12)})` }, res.q.value,
      { f: LL('Q_CLASS', R(13)) }, res.q.cls.label, { f: `9*LN(${R(13)})+44` }]);
  }

  // Hoek-Brown
  const hbRows = [['stasiun', 'GSI', 'mi', 'D', 'sigci_MPa', 'mb', 'mb_aplikasi', 's', 's_aplikasi', 'a', 'a_aplikasi', 'asumsi']];
  for (const st of session.stations) {
    const hb = results.get(st.id)?.result?.hb;
    if (!hb) continue;
    const n = hbRows.length + 1;
    const R = (i) => `${col(i)}${n}`;
    hbRows.push([st.id, hb.gsi, hb.mi, hb.D, hb.sigci,
      { f: `${R(2)}*EXP((${R(1)}-100)/(28-14*${R(3)}))` }, hb.mb,
      { f: `EXP((${R(1)}-100)/(9-3*${R(3)}))` }, hb.s,
      { f: `0.5+(EXP(-${R(1)}/15)-EXP(-20/3))/6` }, hb.a,
      [hb.miAssumed && 'mi dari tabel Hoek', hb.DAssumed && 'D dari metode penggalian'].filter(Boolean).join('; ')]);
  }

  // Kinematics
  const kRows = [['stasiun', 'jenis', 'set', 'arah', 'sudut', 'as', 'bs', 'phi', 'lateral', 'potensi', 'potensi_aplikasi', 'alasan']];
  for (const st of session.stations) {
    const res = results.get(st.id)?.result;
    for (const k of res?.kin ?? []) {
      const n = kRows.length + 1;
      const R = (i) => `${col(i)}${n}`;
      const opp = `MOD(${R(5)}+180,360)`;
      const f = {
        bidang: `AND(${ang(R(3), R(5))}<=${R(8)},${R(4)}>${R(7)},${R(4)}<${R(6)})`,
        'toppling lentur': `AND(${ang(R(3), opp)}<=${R(8)},${R(4)}>=90-${R(6)}+${R(7)})`,
        baji: `AND(COS(RADIANS(${R(3)}-${R(5)}))>0,${R(4)}>${R(7)},${R(4)}<DEGREES(ATAN(TAN(RADIANS(${R(6)}))*COS(RADIANS(${R(3)}-${R(5)})))))`,
        'toppling langsung': `AND(${ang(R(3), opp)}<=${R(8)},${R(4)}>=90-${R(6)})`,
      }[k.kind];
      kRows.push([st.id, k.kind, k.sets.join(' x '), k.dir, k.ang, st.slopeDipDir, st.slopeDip, res.params.phi, res.params.lateral, { f }, k.potential, k.reason]);
    }
  }

  // Conclusion
  const cRows = [['stasiun', 'bagian', 'no', 'teks']];
  for (const st of session.stations) {
    const c = results.get(st.id)?.conclusion;
    if (results.get(st.id)?.stale) cRows.push([st.id, 'Catatan', '', STALE]);
    for (const [k, letter, name] of SECTIONS) (c?.[k] ?? []).forEach((t, i) => cRows.push([st.id, name, `${letter}.${i + 1}`, t]));
  }

  XLSX.utils.book_append_sheet(wb, tws, 'Tabel_Rating');
  XLSX.utils.book_append_sheet(wb, sheet(rmrRows), 'RMR');
  XLSX.utils.book_append_sheet(wb, sheet(smrRows), 'SMR');
  XLSX.utils.book_append_sheet(wb, sheet(qRows), 'Q');
  XLSX.utils.book_append_sheet(wb, sheet(hbRows), 'HoekBrown');
  XLSX.utils.book_append_sheet(wb, sheet(kRows), 'Kinematik');
  XLSX.utils.book_append_sheet(wb, sheet(cRows), 'Kesimpulan');
}

export function conclusionText(session, results) {
  const out = [];
  for (const st of session.stations) {
    const c = results.get(st.id)?.conclusion;
    if (!c || !Object.values(c).some((v) => v.length)) continue;
    out.push(`${st.id}  Pit ${st.pit ?? '-'}, Blok ${st.blok || '-'}`);
    if (results.get(st.id)?.stale) out.push(STALE);
    for (const [k, letter, name] of SECTIONS) {
      out.push(`${letter}. ${name}`);
      c[k].forEach((t, i) => out.push(`${letter}.${i + 1} ${t}`));
    }
    out.push('');
  }
  return out.join('\n');
}
