// Temuan / Analisis / Potensi / Rekomendasi text from an analysis result. Formal technical Indonesian.
import * as T from './tables.js';
import * as RT from './rating.js';
import { formatOrientation } from './orientation.js';

export const ITALIC_TERMS = ['smooth blasting', 'presplitting', 'slickensided', 'shotcrete', 'highwall', 'lowwall', 'sidewall',
  'disposal', 'bedding', 'scaling', 'toppling', 'crest', 'face', 'cleat'];

const lab = (list, id) => list.find((o) => o.id === id)?.label ?? '';
const o = (d, p) => formatOrientation(Math.round(d) % 360, Math.round(p), 'dipdir');
const n2 = (x) => (Math.round(x * 100) / 100).toString();
const low = (s) => s.charAt(0).toLowerCase() + s.slice(1);
// "W2 Lapuk ringan" -> "lapuk ringan (W2)"
const coded = (list, id) => { const l = lab(list, id); const m = /^(\S+) (.*)$/.exec(l); return m && m[1] === id ? `${low(m[2])} (${id})` : low(l); };

export function buildConclusion(r, st) {
  const out = { temuan: [], analisis: [], potensi: [], rekomendasi: [] };
  if (!r.sets.length) return out;
  const p = r.params;

  // Temuan
  const ucs = r.rmr.ok ? r.rmr.rows.find((x) => x.param === 'UCS') : null;
  out.temuan.push(`Litologi ${low(lab(T.LITHO, st.litho) || 'belum diisi')}${st.lithoNote ? ` (${st.lithoNote})` : ''}, ${st.weathering ? coded(T.WEATHERING, st.weathering) : 'pelapukan belum diisi'}, kelas kekuatan ${st.strength ?? '-'}${ucs ? ` dengan UCS ${n2(ucs.input)} MPa (${ucs.assumed ? 'asumsi, ' : ''}${ucs.note})` : ''}.`);
  if (st.slopeDipDir != null) out.temuan.push(`Lereng ${low(lab(T.SLOPE_TYPE, st.slopeType) || '')} berorientasi ${o(st.slopeDipDir, st.slopeDip)}${st.slopeHeight ? `, tinggi ${st.slopeHeight} m` : ''}, ${low(lab(T.EXCAVATION, st.excavation) || 'metode penggalian belum diisi')}.`);
  out.temuan.push(`Teridentifikasi ${r.sets.length} set bidang diskontinuitas: ${r.sets.map((s) => `${s.name} ${s.dipDir != null ? o(s.dipDir, s.dip) : ''} (${s.count} pengukuran${s.spacing ? `, spasi ${lab(T.SPACING, s.spacing)}` : ''}${s.persistence ? `, persistensi ${lab(T.PERSISTENCE, s.persistence)}` : ''}${s.infilling ? `, isian ${low(lab(T.INFILLING, s.infilling))}` : ''})`).join('; ')}${r.random ? `; ${r.random} kekar tidak masuk set` : ''}.`);
  out.temuan.push(`Kondisi air tanah ${low(lab(T.WATER, st.water) || 'belum diisi')}${st.rqd != null ? `, RQD ${st.rqd}%` : ''}${st.gsi != null ? `, GSI ${st.gsi}` : ''}.`);
  if (st.note) out.temuan.push(`Catatan lapangan: ${st.note}`);

  // Analisis
  const assumed = [];
  if (r.rmr.ok) {
    out.analisis.push(`RMR dasar ${r.rmr.value} (kelas ${r.rmr.cls.label}, ${low(r.rmr.cls.desc)}), kondisi bidang diambil dari set ${r.critical.set.name}${r.critical.basis === 'kondisi' ? ' (kondisi terburuk, SMR belum dapat dihitung)' : ' (SMR terendah)'}.`);
    for (const row of r.rmr.rows) if (row.assumed) assumed.push(`${row.param} ${n2(+row.input)} (${row.note})`);
  }
  if (r.smr.min) {
    const m = r.smr.min;
    out.analisis.push(`SMR terendah ${n2(m.value)} pada ${m.name} (${m.mode}), kelas ${m.cls.label} ${low(m.cls.desc)}, ${low(m.cls.stability)}. F1 ${m.F1}, F2 ${m.F2}, F3 ${m.F3}, F4 ${m.F4}.`);
  }
  if (r.q.ok) {
    out.analisis.push(`Nilai Q ${n2(r.q.value)} (${low(r.q.cls.label)}); pembanding RMR = 9 ln Q + 44 = ${n2(9 * Math.log(r.q.value) + 44)}.`);
    assumed.push(`SRF ${p.srf}`, `Jw dari kondisi air`);
  }
  if (r.hb) {
    out.analisis.push(`Parameter Hoek-Brown: GSI ${r.hb.gsi}, mi ${r.hb.mi}, D ${r.hb.D}, σci ${r.hb.sigci != null ? `${n2(r.hb.sigci)} MPa` : 'belum ada'}, mb ${r.hb.mb.toFixed(3)}, s ${r.hb.s.toExponential(3)}, a ${r.hb.a.toFixed(3)}.`);
    if (r.hb.miAssumed) assumed.push(`mi ${r.hb.mi} dari tabel Hoek`);
    if (r.hb.DAssumed) assumed.push(`D ${r.hb.D} dari metode penggalian`);
    if (r.hb.sigciAssumed) assumed.push(`σci ${n2(r.hb.sigci)} MPa (bukan hasil uji)`);
  }
  assumed.push(`sudut gesek ${p.phi}°`, `batas lateral ${p.lateral}°`);
  out.analisis.push(`Asumsi yang dipakai: ${assumed.join(', ')}.`);
  if (r.missing.length) out.analisis.push(`Belum dapat dihitung lengkap, data kurang: ${r.missing.join(', ')}.`);

  // Potensi
  const pot = r.kin.filter((k) => k.potential);
  const setO = (name) => { const s = r.sets.find((x) => x.name === name); return s ? ` (${o(s.dipDir, s.dip)})` : ''; };
  for (const k of pot) out.potensi.push(`Potensi ${k.kind === 'bidang' ? 'longsoran bidang' : k.kind} pada ${k.sets.map((s) => s + setO(s)).join(' dan ')}: ${k.reason}.`);
  if (!pot.length && r.kin.length) out.potensi.push(`Tidak ada mekanisme longsoran yang memenuhi kriteria kinematik pada sudut gesek ${p.phi}°.`);
  if (r.smr.min) out.potensi.push(`Menurut kelas SMR ${r.smr.min.cls.label}: ${low(r.smr.min.cls.failure)}.`);

  // Rekomendasi
  if (r.smr.min) {
    const v = Math.min(100, Math.max(10, r.smr.min.value)); // Romana bands cover 10-100
    const bands = RT.ROMANA_SUPPORT.rows.filter((b) => v >= b.smin && v <= b.smax);
    out.rekomendasi.push(`Tindakan menurut Romana untuk SMR ${n2(r.smr.min.value)}: ${bands.map((b) => low(b.label)).join('; ')}.`);
    if (r.smr.min.value < 10) out.rekomendasi.push('SMR di bawah 10 berada di luar rentang data Romana; lereng perlu ditinjau ulang secara menyeluruh.');
  }
  if (pot.some((k) => k.kind === 'bidang' || k.kind === 'baji')) out.rekomendasi.push('Evaluasi ulang geometri lereng (sudut dan tinggi jenjang) terhadap set penyebab longsoran, dan lakukan analisis stabilitas dengan parameter Hoek-Brown di atas.');
  if (pot.some((k) => k.kind.startsWith('toppling'))) out.rekomendasi.push('Lakukan scaling pada blok lepas di face dan pantau crest terhadap retakan tarik.');
  if (['basah', 'menetes', 'mengalir'].includes(st.water)) out.rekomendasi.push('Perbaiki drainase permukaan dan pertimbangkan drainase dalam untuk menurunkan tekanan air pada bidang diskontinuitas.');
  return out;
}

// A user edit keeps the hash it was first based on, so a later change of inputs still shows as stale.
export function saveSummaryEdit(prev, current, sec, text, inputHash) {
  const lines = text.split('\n').map((t) => t.trim()).filter(Boolean);
  return { ...current, [sec]: lines, edited: true, hash: prev?.edited ? prev.hash : inputHash };
}
