// Kalkulator: stand-alone conversions. Each tool keeps its inputs in memory and recomputes on every keystroke.
import * as C from './convert.js';
import { triaxialSvg } from './charts.js';

const TOOLS = [
  ['triaxial', 'Triaxial ke parameter batuan', 'Data uji σ3 dan σ1 menjadi σci, mi (Hoek-Brown) serta c, φ (Mohr-Coulomb), lengkap dengan grafik selubung.'],
  ['hbmc', 'Hoek-Brown ke Mohr-Coulomb', 'GSI, mi, D, dan σci menjadi c′ dan φ′ setara untuk lereng, σcm, serta modulus Erm untuk Slide atau GeoStudio.'],
  ['mcucs', 'Mohr-Coulomb dan UCS', 'c dan φ menjadi UCS, atau UCS dan φ menjadi c.'],
  ['pli', 'Point load ke UCS', 'Is dan diameter ekuivalen menjadi Is50 dan UCS.'],
  ['schmidt', 'Schmidt hammer ke UCS', 'Nilai pantul R menjadi perkiraan UCS dari korelasi terbitan.'],
  ['satuan', 'Satuan dan berat isi', 'MPa, kPa, kg/cm², psi, t/m², serta densitas ke berat isi.'],
];
const state = {
  triaxial: { rows: [{ s3: '', s1: '' }, { s3: '', s1: '' }, { s3: '', s1: '' }, { s3: '', s1: '' }] },
  hbmc: { sigci: '', gsi: '', mi: '', D: '0.7', gamma: '25', H: '', ei: '' },
  mcucs: { c: '', phi: '', ucs: '' },
  pli: { is: '', de: '50', k: '24' },
  schmidt: { r: '' },
  satuan: { v: '', u: 'MPa', rho: '' },
};
const num = (v) => (v === '' || v == null ? NaN : Number(String(v).replace(',', '.')));
const g = (x, d = 3) => (Number.isFinite(x) ? String(+x.toPrecision(d + 1)) : '-');

function field(tool, key, label, unit = '', hint = '') {
  return `<label class="o-param"><span>${label}${hint ? `<small class="hint">${hint}</small>` : ''}</span><input inputmode="decimal" data-calc="${tool}" data-key="${key}" value="${state[tool][key] ?? ''}">${unit ? `<em>${unit}</em>` : ''}</label>`;
}
const res = (rows) => `<div class="c-res">${rows.map(([k, v, u = '']) => `<div><span>${k}</span><b>${v}</b><em>${u}</em></div>`).join('')}</div>`;
const note = (t) => `<p class="foot">${t}</p>`;

function compute(tool, esc) {
  const s = state[tool];
  if (tool === 'triaxial') {
    const pts = s.rows.map((r) => ({ s3: num(r.s3), s1: num(r.s1) })).filter((p) => Number.isFinite(p.s3) && Number.isFinite(p.s1));
    if (pts.length < 3) return note('Isi minimal 3 pasangan σ3 dan σ1. Masukkan hasil UCS sebagai σ3 = 0.');
    try {
      const r = C.triaxialFit(pts);
      const ok = r.hb.valid && r.mc.valid;
      return `${res([['σci (Hoek-Brown)', g(r.hb.sigci), 'MPa'], ['mi', g(r.hb.mi)], ['R² Hoek-Brown', g(r.hb.r2, 4)],
        ['c (Mohr-Coulomb)', g(r.mc.c), 'MPa'], ['φ', g(r.mc.phi), '°'], ['R² Mohr-Coulomb', g(r.mc.r2, 4)], ['UCS dari c dan φ', g(C.mcToUcs(r.mc.c, r.mc.phi)), 'MPa']])}
        ${ok ? '' : '<p class="warn">Data tidak membentuk selubung yang wajar. Periksa satuan dan urutan σ3 dan σ1.</p>'}
        <div class="c-chart">${triaxialSvg(pts, r.hb.valid ? r.hb : null, r.mc.valid ? r.mc : null)}</div>
        ${note('Hoek-Brown batuan utuh: regresi linear (σ1 - σ3)² terhadap σ3, dengan σci = √intersep dan mi = kemiringan / σci (Hoek & Brown 1980; Hoek 2007). Mohr-Coulomb: regresi σ1 = kσ3 + b, φ = asin((k - 1)/(k + 1)), c = b(1 - sin φ)/(2 cos φ).')}`;
    } catch (e) { return note(esc(e.message)); }
  }
  if (tool === 'hbmc') {
    const v = Object.fromEntries(Object.entries(s).map(([k, x]) => [k, num(x)]));
    if (![v.sigci, v.gsi, v.mi, v.D, v.gamma, v.H].every(Number.isFinite)) return note('Isi σci, GSI, mi, D, berat isi, dan tinggi lereng.');
    const r = C.hbToMc(v);
    return `${res([['mb', g(r.mb, 4)], ['s', r.s.toExponential(3)], ['a', g(r.a, 4)], ['σcm, kekuatan massa global', g(r.sigcm), 'MPa'],
      ['σc massa = σci·s^a', g(r.sigc), 'MPa'], ['σt massa', g(r.sigt), 'MPa'], ['σ3max lereng', g(r.sigma3max), 'MPa'],
      ['c′ setara', g(r.c * 1000), 'kPa'], ['φ′ setara', g(r.phi), '°'], ['Erm', g(C.ermHD({ gsi: v.gsi, D: v.D, ei: Number.isFinite(v.ei) ? v.ei : 0 })), 'MPa']])}
      ${note(`Hoek, Carranza-Torres & Corkum (2002): σ3max = 0.72 σcm (σcm/γH)^-0.91 untuk lereng, lalu c′ dan φ′ dari kecocokan garis lurus pada rentang σt sampai σ3max. Erm: Hoek & Diederichs (2006), ${Number.isFinite(v.ei) ? 'persamaan umum dengan Ei' : 'persamaan sederhana tanpa Ei'}.`)}`;
  }
  if (tool === 'mcucs') {
    const c = num(s.c), phi = num(s.phi), ucs = num(s.ucs);
    if (!Number.isFinite(phi)) return note('Isi φ, lalu c atau UCS.');
    return `${res([Number.isFinite(c) ? ['UCS dari c dan φ', g(C.mcToUcs(c, phi)), 'MPa'] : ['UCS dari c dan φ', '-', ''],
      Number.isFinite(ucs) ? ['c dari UCS dan φ', g(C.cFromUcs(ucs, phi)), 'MPa'] : ['c dari UCS dan φ', '-', '']])}
      ${note('UCS = 2c cos φ / (1 - sin φ), dari kriteria Mohr-Coulomb pada σ3 = 0.')}`;
  }
  if (tool === 'pli') {
    const is = num(s.is), de = num(s.de), k = num(s.k);
    if (![is, de, k].every(Number.isFinite)) return note('Isi Is, De, dan K.');
    const r = C.pliToUcs({ is, de, k });
    return `${res([['F = (De/50)^0.45', g((de / 50) ** 0.45, 4)], ['Is50', g(r.is50), 'MPa'], ['UCS = K · Is50', g(r.ucs), 'MPa']])}
      ${note('Koreksi ukuran ISRM (1985). K umumnya 20-25; batuan lemah dan berlapis bisa jauh lebih rendah, jadi gunakan K lokal kalau ada.')}`;
  }
  if (tool === 'schmidt') {
    const r = num(s.r);
    if (!Number.isFinite(r)) return note('Isi nilai pantul R (palu tipe L).');
    return `${res(C.schmidtToUcs(r).map((x) => [`${x.label}, ${x.note}`, g(x.ucs), 'MPa']))}
      <p class="warn">Kedua korelasi dibuat untuk batuan keras. Untuk batupasir, batulempung, dan batubara lemah, anggap hasilnya kasar dan tandai sebagai asumsi.</p>
      ${note('Katz dkk. (2000): UCS = 2.21 e^(0.07R). Aydin & Basu (2005): UCS = 1.45 e^(0.07R).')}`;
  }
  if (tool === 'satuan') {
    const v = num(s.v), rho = num(s.rho);
    const mpa = Number.isFinite(v) ? C.toMPa(v, s.u) : NaN;
    return `${res([['MPa', g(mpa, 5)], ['kPa', g(C.fromMPa(mpa, 'kPa'), 5)], ['kg/cm²', g(C.fromMPa(mpa, 'kgcm2'), 5)], ['t/m²', g(C.fromMPa(mpa, 'ton_m2'), 5)], ['psi', g(C.fromMPa(mpa, 'psi'), 5)],
      ['Berat isi dari densitas', Number.isFinite(rho) ? g(C.unitWeight(rho), 4) : '-', 'kN/m³']])}${note('1 kg/cm² = 0.0980665 MPa; 1 psi = 0.00689476 MPa; berat isi = densitas × 9.80665.')}`;
  }
  return '';
}

function form(tool) {
  if (tool === 'triaxial') {
    return `${state.triaxial.rows.map((r, i) => `<div class="c-row"><b>${i + 1}</b>${field('triaxial', `s3-${i}`, 'σ3', 'MPa')}${field('triaxial', `s1-${i}`, 'σ1', 'MPa')}</div>`).join('')}
      <div class="o-actions"><button class="btn" data-act="calcAddRow">Tambah baris</button></div>`;
  }
  if (tool === 'hbmc') return field('hbmc', 'sigci', 'σci, UCS batuan utuh', 'MPa') + field('hbmc', 'gsi', 'GSI') + field('hbmc', 'mi', 'mi')
    + field('hbmc', 'D', 'Faktor D', '', '0 tidak terganggu, 0.7 gali mekanis, 1 peledakan produksi') + field('hbmc', 'gamma', 'Berat isi γ', 'kN/m³')
    + field('hbmc', 'H', 'Tinggi lereng H', 'm') + field('hbmc', 'ei', 'Ei batuan utuh', 'MPa', 'opsional, untuk Erm');
  if (tool === 'mcucs') return field('mcucs', 'c', 'Kohesi c', 'MPa') + field('mcucs', 'phi', 'Sudut gesek φ', '°') + field('mcucs', 'ucs', 'UCS', 'MPa');
  if (tool === 'pli') return field('pli', 'is', 'Is, indeks point load', 'MPa') + field('pli', 'de', 'De, diameter ekuivalen', 'mm') + field('pli', 'k', 'Faktor K', '', 'default 24');
  if (tool === 'schmidt') return field('schmidt', 'r', 'Nilai pantul R', '', 'rata-rata bacaan, palu tipe L');
  if (tool === 'satuan') {
    const opt = [['MPa', 'MPa'], ['kPa', 'kPa'], ['kgcm2', 'kg/cm²'], ['ton_m2', 't/m²'], ['psi', 'psi']]
      .map(([k, t]) => `<option value="${k}"${state.satuan.u === k ? ' selected' : ''}>${t}</option>`).join('');
    return `${field('satuan', 'v', 'Nilai')}<label class="o-param"><span>Satuan asal</span><select class="o-select" data-calc="satuan" data-key="u">${opt}</select></label>${field('satuan', 'rho', 'Densitas', 'g/cm³')}`;
  }
  return '';
}

export function calcView(hash, H) {
  const tool = hash.split('/')[2];
  const t = TOOLS.find((x) => x[0] === tool);
  if (!t) {
    H.setBar('Kalkulator', '#/', '‹ Menu');
    return `<div class="launch wide-calc"><div class="l-head"><h1>Kalkulator</h1><p>Konversi hasil uji laboratorium dan lapangan. Rumus dan sumbernya ditampilkan di setiap alat.</p></div>
      <div class="c-tools">${TOOLS.map(([k, name, desc]) => `<a class="l-tile" href="#/kalkulator/${k}"><b>${name}</b><span>${desc}</span></a>`).join('')}</div></div>`;
  }
  H.setBar(t[1], '#/kalkulator', '‹ Kalkulator');
  return `<div class="c-page"><div class="o-head"><h1>${t[1]}</h1><p>${t[2]}</p></div>
    <div class="c-grid"><div class="o-card"><h2>Masukan</h2>${form(tool)}</div>
    <div class="o-card"><h2>Hasil</h2><div id="calc-out">${compute(tool, H.esc)}</div><div class="o-actions"><button class="btn" data-act="calcCopy">Salin hasil</button></div><p class="foot" id="calc-msg"></p></div></div></div>`;
}

// Called on every keystroke in a calculator field; updates only the result panel so typing is not interrupted.
export function calcInput(el, esc) {
  const tool = el.dataset.calc, key = el.dataset.key;
  if (tool === 'triaxial') { const [f, i] = key.split('-'); state.triaxial.rows[+i][f] = el.value; } else state[tool][key] = el.value;
  document.getElementById('calc-out').innerHTML = compute(tool, esc);
}
export function calcAddRow() { state.triaxial.rows.push({ s3: '', s1: '' }); }
export const CALC_TOOLS = TOOLS.map((t) => t[0]);
