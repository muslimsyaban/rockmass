// SVG strings for the strike rose and the pole stereonet; used on screen and for the PNG in the export.
import { strikeRose, project } from './structure.js';
import { setColor } from './photo.js';

const R = Math.PI / 180;
const RAD = 120, C = 150;
const f = (n) => n.toFixed(1);
const ring = `<circle cx="${C}" cy="${C}" r="${RAD}" fill="#fff" stroke="#8e8e93" stroke-width="1.2"/>
  <line x1="${C}" y1="${C - RAD - 8}" x2="${C}" y2="${C - RAD}" stroke="#3a3a3c" stroke-width="1.5"/>
  <text x="${C}" y="${C - RAD - 12}" text-anchor="middle" font-size="13" fill="#3a3a3c">N</text>`;
const wrap = (inner, title) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" font-family="system-ui, Roboto, Arial, sans-serif">
  <text x="8" y="18" font-size="13" fill="#6c6c72">${title}</text>${inner}</svg>`;

function roseG(st) {
  const bins = strikeRose(st.joints);
  const max = Math.max(1, ...bins);
  const grid = [0.33, 0.66].map((k) => `<circle cx="${C}" cy="${C}" r="${f(RAD * k)}" fill="none" stroke="#e5e5ea"/>`).join('');
  const petals = bins.flatMap((n, i) => {
    if (!n) return [];
    const r = RAD * Math.sqrt(n / max); // area-true petals
    return [0, 180].map((off) => {
      const a0 = (i * 10 + off) * R, a1 = ((i + 1) * 10 + off) * R;
      const p = (a) => `${f(C + r * Math.sin(a))},${f(C - r * Math.cos(a))}`;
      return `<path data-petal="${i}" d="M${C},${C} L${p(a0)} A${f(r)},${f(r)} 0 0 1 ${p(a1)} Z" fill="#1f5ed8" fill-opacity=".75" stroke="#fff" stroke-width=".8"/>`;
    });
  }).join('');
  return ring + grid + petals;
}

function slopeCircle(dipDir, dip) {
  // Great circle: every line in the plane, from strike direction through dip direction to the opposite strike.
  const pts = [];
  for (let t = 0; t <= 180; t += 5) {
    const s = [Math.sin((dipDir - 90) * R), Math.cos((dipDir - 90) * R), 0];
    const d = [Math.cos(dip * R) * Math.sin(dipDir * R), Math.cos(dip * R) * Math.cos(dipDir * R), -Math.sin(dip * R)];
    const v = s.map((c, k) => Math.cos(t * R) * c + Math.sin(t * R) * d[k]);
    const pl = Math.asin(Math.min(1, -v[2])), tr = Math.atan2(v[0], v[1]);
    const r = Math.SQRT2 * Math.sin((Math.PI / 2 - pl) / 2);
    pts.push(`${f(C + RAD * r * Math.sin(tr))},${f(C - RAD * r * Math.cos(tr))}`);
  }
  return `<polyline data-slope="1" points="${pts.join(' ')}" fill="none" stroke="#3a3a3c" stroke-width="1.6" stroke-dasharray="5 4"/>`;
}

function stereoG(st) {
  const poles = st.joints.filter((j) => j.dipDir != null && j.dip != null).map((j) => {
    const p = project(j.dipDir, j.dip);
    return `<circle data-pole="${j.id}" cx="${f(C + RAD * p.x)}" cy="${f(C - RAD * p.y)}" r="4.5" fill="${setColor(j.set)}" stroke="#fff" stroke-width="1"/>`;
  }).join('');
  const slope = st.slopeDipDir != null && st.slopeDip != null ? slopeCircle(st.slopeDipDir, st.slopeDip) : '';
  const cross = `<path d="M${C - 5},${C} h10 M${C},${C - 5} v10" stroke="#c7c7cc"/>`;
  return ring + cross + slope + poles;
}

const measured = (st) => st.joints.filter((j) => j.dipDir != null && j.dip != null).length;
export const roseSvg = (st) => wrap(roseG(st), 'Roset strike');
export const stereoSvg = (st) => wrap(stereoG(st), 'Pole kekar');

export function stationChartSvg(st) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 340" width="1200" height="680" font-family="system-ui, Roboto, Arial, sans-serif">
  <rect width="600" height="340" fill="#fff"/>
  <text x="16" y="26" font-size="16" font-weight="600" fill="#111114">${String(st.id).replace(/[<&]/g, '')}, n = ${measured(st)}</text>
  <text x="16" y="330" font-size="11" fill="#6c6c72">Roset strike 10°, stereonet equal-area belahan bawah, garis putus-putus = lereng</text>
  <g transform="translate(0,25)">${roseG(st)}</g><g transform="translate(300,25)">${stereoG(st)}</g></svg>`;
}

// ---------- analysis charts (Olah data) ----------
// Stability classes are ordinal: one blue ramp, darkest = best. Class labels always shown, so colour is never alone.
export const CLASS_FILL = { I: '#0f4a96', II: '#1b64be', III: '#338ced', IV: '#84b9f3', V: '#9dc8f7' };
const TXT = '#191919', SUB = '#666666', TRACK = '#eef0f4', GRID = '#dedee3';
const FONT = 'font-family="system-ui, Roboto, Arial, sans-serif"';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fx1 = (x) => String(Math.round(x * 10) / 10);

const RMR_MAX = { UCS: 15, RQD: 20, Spasi: 20, Persistensi: 6, Bukaan: 6, Kekasaran: 6, Isian: 6, Pelapukan: 6, 'Air tanah': 15 };

export function rmrBarsSvg(rmr) {
  const W = 560, L = 120, BW = 360, RH = 30, top = 8;
  const unit = BW / 20;
  const rows = rmr.rows.map((row, i) => {
    const y = top + i * RH, max = RMR_MAX[row.param] ?? 20, w = Math.max(0, row.rating) * unit;
    return `<g data-bar="${esc(row.param)}"><title>${esc(row.param)}: rating ${row.rating} dari maksimum ${max}${row.assumed ? ' (asumsi)' : ''}</title>
      <text x="${L - 10}" y="${y + 18}" text-anchor="end" font-size="13" fill="${TXT}">${esc(row.param)}</text>
      <rect x="${L}" y="${y + 6}" width="${max * unit}" height="16" rx="4" fill="${TRACK}"/>
      ${w ? `<rect x="${L}" y="${y + 6}" width="${f(w)}" height="16" rx="4" fill="#257de0"/>` : ''}
      <text x="${L + Math.max(w, 0) + 6}" y="${y + 18}" font-size="13" fill="${TXT}">${row.rating}${row.assumed ? '*' : ''}</text></g>`;
  }).join('');
  const H = top + rmr.rows.length * RH + 24;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" ${FONT} role="img" aria-label="Rating RMR per parameter">${rows}
    <text x="${L}" y="${H - 6}" font-size="12" fill="${SUB}">Bar abu-abu = rating maksimum parameter. * = nilai asumsi.</text></svg>`;
}

export function smrBarsSvg(smr) {
  const W = 560, L = 150, BW = 370, RH = 32, top = 26;
  const x = (v) => L + (Math.max(0, Math.min(100, v)) / 100) * BW;
  const bands = [[0, 'V'], [20, 'IV'], [40, 'III'], [60, 'II'], [80, 'I']].map(([v, c]) =>
    `<line x1="${x(v)}" x2="${x(v)}" y1="${top - 6}" y2="${top + smr.items.length * RH}" stroke="${GRID}"/>
     <text x="${x(v) + BW / 10}" y="${top - 10}" text-anchor="middle" font-size="12" fill="${SUB}">${c}</text>`).join('');
  const rows = smr.items.map((it, i) => {
    const y = top + i * RH, end = x(it.value);
    return `<g data-bar="${esc(it.name)}"><title>${esc(it.name)} (${it.mode}): SMR ${fx1(it.value)}, kelas ${it.cls.label}, ${it.cls.desc.toLowerCase()}</title>
      <text x="${L - 10}" y="${y + 19}" text-anchor="end" font-size="13" fill="${TXT}">${esc(it.name)} ${it.mode}</text>
      <rect x="${L}" y="${y + 7}" width="${f(Math.max(3, end - L))}" height="18" rx="${end - L > 8 ? 4 : 1.5}" fill="${CLASS_FILL[it.cls.label]}"/>
      <text x="${Math.max(end, L + 3) + 6}" y="${y + 20}" font-size="13" fill="${TXT}">${fx1(it.value)}</text></g>`;
  }).join('');
  const H = top + smr.items.length * RH + 26;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" ${FONT} role="img" aria-label="SMR per set dan baji">
    ${bands}${rows}
    <text x="${L}" y="${H - 6}" font-size="12" fill="${SUB}">Kelas Romana V sampai I, skala 0-100. Warna gelap = kelas lebih baik.</text></svg>`;
}

const rPole = (dip) => Math.SQRT2 * Math.sin((dip * R) / 2);
const rLine = (plunge) => Math.SQRT2 * Math.sin(((90 - plunge) * R) / 2);
const pt = (rr, az) => [C + RAD * rr * Math.sin(az * R), C - RAD * rr * Math.cos(az * R)];
function sector(r1, r2, a1, a2) {
  const outer = [], inner = [];
  for (let a = a1; a <= a2 + 0.01; a += 2) { outer.push(pt(r2, a)); inner.unshift(pt(r1, a)); }
  return `M${[...outer, ...inner].map(([px, py]) => `${f(px)},${f(py)}`).join(' L')} Z`;
}

export function kinStereoSvg(st, res) {
  const as = st.slopeDipDir, bs = st.slopeDip;
  const { phi, lateral } = res.params;
  let zones = '';
  if (as != null && bs != null) {
    if (bs > phi) zones += `<path data-zone="bidang" d="${sector(rPole(phi), rPole(bs), as + 180 - lateral, as + 180 + lateral)}" fill="#f47230" fill-opacity=".18"/>`;
    const need = Math.min(90, 90 - bs + phi);
    zones += `<path data-zone="toppling" d="${sector(rPole(need), rPole(90), as - lateral, as + lateral)}" fill="#6a4ce2" fill-opacity=".16"/>`;
    zones += slopeCircle(as, bs) + `<circle cx="${C}" cy="${C}" r="${f(RAD * rLine(phi))}" fill="none" stroke="${SUB}" stroke-width="1.2" stroke-dasharray="3 3"/>`;
  }
  const poles = st.joints.filter((j) => j.dipDir != null && j.dip != null).map((j) => {
    const [px, py] = pt(rPole(j.dip), j.dipDir + 180);
    return `<circle data-pole="${j.id}" cx="${f(px)}" cy="${f(py)}" r="4.5" fill="${setColor(j.set)}" stroke="#fff" stroke-width="2"><title>${esc(j.no || '')} ${Math.round(j.dipDir)}/${Math.round(j.dip)}${j.set ? `, set ${esc(j.set)}` : ''}</title></circle>`;
  }).join('');
  const ix = res.kin.filter((k) => k.kind === 'baji').map((k, i) => {
    const [px, py] = pt(rLine(k.ang), k.dir);
    const s = k.potential ? 6 : 4.5;
    return `<g data-ix="${i}"><title>Garis potong ${esc(k.sets.join(' x '))}: ${Math.round(k.dir)}/${Math.round(k.ang)}${k.potential ? ', berpotensi baji' : ''}</title>
      <path d="M${f(px - s)},${f(py - s)} L${f(px + s)},${f(py + s)} M${f(px - s)},${f(py + s)} L${f(px + s)},${f(py - s)}" stroke="${k.potential ? TXT : SUB}" stroke-width="${k.potential ? 2.5 : 1.5}"/></g>`;
  }).join('');
  const legend = `<g font-size="12" fill="${TXT}">
    <rect x="12" y="292" width="12" height="12" rx="2" fill="#f47230" fill-opacity=".35"/><text x="30" y="302">zona longsoran bidang</text>
    <rect x="170" y="292" width="12" height="12" rx="2" fill="#6a4ce2" fill-opacity=".35"/><text x="188" y="302">zona toppling</text>
    <text x="12" y="322" fill="${SUB}">Putus-putus tebal: lereng. Tipis: φ ${phi}°.</text>
    <text x="12" y="340" fill="${SUB}">Titik: pole kekar. Silang: garis potong set.</text></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 348" ${FONT} role="img" aria-label="Stereonet kinematik, equal-area belahan bawah">
    ${ring}${zones}${poles}${ix}${legend}</svg>`;
}

export function overviewSvg(items) {
  const W = 640, L = 80, BW = 470, GH = 54, top = 34;
  const x = (v) => L + (Math.max(0, Math.min(100, v)) / 100) * BW;
  const grid = [0, 20, 40, 60, 80, 100].map((v) => `<line x1="${x(v)}" x2="${x(v)}" y1="${top - 4}" y2="${top + items.length * GH}" stroke="${GRID}"/>
    <text x="${x(v)}" y="${top + items.length * GH + 16}" text-anchor="middle" font-size="12" fill="${SUB}">${v}</text>`).join('');
  const bar = (v, y, color, name, label) => (v == null ? `<text x="${L + 4}" y="${y + 13}" font-size="12" fill="${SUB}">${label} belum ada</text>`
    : `<g data-bar="${esc(name)}"><title>${esc(name)}: ${label} ${fx1(v)}</title>${x(v) > L ? `<rect x="${L}" y="${y}" width="${f(x(v) - L)}" height="18" rx="4" fill="${color}"/>` : ''}
       <text x="${x(v) + 6}" y="${y + 14}" font-size="13" fill="${TXT}">${fx1(v)}</text></g>`);
  const rows = items.map((it, i) => {
    const y = top + i * GH, r = it.result;
    return `<text x="${L - 10}" y="${y + 26}" text-anchor="end" font-size="13" font-weight="600" fill="${TXT}">${esc(it.id)}</text>
      ${bar(r?.rmr?.ok ? r.rmr.value : null, y + 4, '#257de0', `${it.id} RMR`, 'RMR dasar')}
      ${bar(r?.smr?.min ? r.smr.min.value : null, y + 26, '#f47230', `${it.id} SMR`, 'SMR terendah')}`;
  }).join('');
  const H = top + items.length * GH + 26;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" ${FONT} role="img" aria-label="RMR dan SMR per stasiun">
    <rect x="${L}" y="6" width="12" height="12" rx="3" fill="#257de0"/><text x="${L + 18}" y="16" font-size="12" fill="${TXT}">RMR dasar</text>
    <rect x="${L + 110}" y="6" width="12" height="12" rx="3" fill="#f47230"/><text x="${L + 128}" y="16" font-size="12" fill="${TXT}">SMR terendah</text>
    ${grid}${rows}</svg>`;
}

// ---------- classification scales: "where does this station fall" ----------
const Q_FILL = ['#cce3fd', '#b6d5f8', '#9dc8f7', '#84b9f3', '#6aabf1', '#519ced', '#338ced', '#2370cd', '#0f4a96'];
const SCALES = {
  rmr: { lo: 0, hi: 100, bands: [[0, 20, 'V', 'Sangat buruk'], [20, 40, 'IV', 'Buruk'], [40, 60, 'III', 'Sedang'], [60, 80, 'II', 'Baik'], [80, 100, 'I', 'Sangat baik']] },
  smr: { lo: 0, hi: 100, bands: [[0, 20, 'V', 'Tidak stabil sepenuhnya'], [20, 40, 'IV', 'Tidak stabil'], [40, 60, 'III', 'Stabil sebagian'], [60, 80, 'II', 'Stabil'], [80, 100, 'I', 'Stabil sepenuhnya']] },
  q: { log: true, lo: 0.001, hi: 1000, bands: [[0.001, 0.01, '<0.01', 'Luar biasa buruk'], [0.01, 0.1, '0.01', 'Ekstrem buruk'], [0.1, 1, '0.1', 'Sangat buruk'],
    [1, 4, '1', 'Buruk'], [4, 10, '4', 'Sedang'], [10, 40, '10', 'Baik'], [40, 100, '40', 'Sangat baik'], [100, 400, '100', 'Ekstrem baik'], [400, 1000, '400', 'Luar biasa baik']] },
};

export function classScaleSvg(kind, value) {
  const S = SCALES[kind], W = 600, L = 18, BW = 564, y0 = 44, bh = 26;
  const pos = (v) => {
    const c = Math.min(S.hi, Math.max(S.lo, v));
    const t = S.log ? (Math.log10(c) - Math.log10(S.lo)) / (Math.log10(S.hi) - Math.log10(S.lo)) : (c - S.lo) / (S.hi - S.lo);
    return L + t * BW;
  };
  const fill = (i) => (kind === 'q' ? Q_FILL[i] : CLASS_FILL[S.bands[i][2]]);
  const inBand = S.bands.findIndex(([a, b], i) => (value >= a || i === 0) && (value < b || i === S.bands.length - 1));
  const bands = S.bands.map(([a, b, label, desc], i) => {
    const x1 = pos(a), x2 = pos(b), dark = i >= (kind === 'q' ? 6 : 2);
    return `<g data-band="${label}"><title>${label}: ${desc}</title><rect x="${f(x1 + 1)}" y="${y0}" width="${f(x2 - x1 - 2)}" height="${bh}" rx="4" fill="${fill(i)}"${i === inBand ? '' : ' fill-opacity=".55"'}/>
      <text x="${f((x1 + x2) / 2)}" y="${y0 + 17}" text-anchor="middle" font-size="${kind === 'q' ? 11 : 13}" font-weight="600" fill="${dark ? '#fff' : TXT}">${label}</text></g>`;
  }).join('');
  const ticks = kind === 'q' ? [0.001, 0.01, 0.1, 1, 10, 100, 1000] : [0, 20, 40, 60, 80, 100];
  const axis = ticks.map((t) => `<text x="${f(pos(t))}" y="${y0 + bh + 16}" text-anchor="middle" font-size="11" fill="${SUB}">${t}</text>`).join('');
  const x = pos(value), shown = kind === 'q' ? String(Math.round(value * 100) / 100) : fx1(value);
  const [, , label, desc] = S.bands[inBand];
  const marker = `<g data-marker="${shown}"><line x1="${f(x)}" x2="${f(x)}" y1="${y0 - 8}" y2="${y0 + bh + 4}" stroke="${TXT}" stroke-width="2.5"/>
    <path d="M${f(x - 7)},${y0 - 18} L${f(x + 7)},${y0 - 18} L${f(x)},${y0 - 8} Z" fill="${TXT}"/>
    <text x="${f(Math.min(Math.max(x, 70), W - 70))}" y="${y0 - 24}" text-anchor="middle" font-size="13" font-weight="700" fill="${TXT}">Stasiun ini: ${shown}</text></g>`;
  const cap = kind === 'q' ? `Masuk kelas "${desc}" (skala logaritmik)` : `Masuk kelas ${label}, ${desc.toLowerCase()}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} 112" ${FONT} role="img" aria-label="${kind.toUpperCase()} ${shown}: ${cap}">
    ${bands}${axis}${marker}<text x="${L}" y="106" font-size="13" fill="${TXT}">${cap}</text></svg>`;
}

const GSI_ROWS = [['intact', 'Utuh / masif'], ['blocky', 'Blocky'], ['vblocky', 'Very blocky'], ['disturbed', 'Blocky / seamy'], ['disintegrated', 'Disintegrated'], ['laminated', 'Laminated / sheared']];
const GSI_COLS = [['vgood', 'Sangat baik'], ['good', 'Baik'], ['fair', 'Sedang'], ['poor', 'Buruk'], ['vpoor', 'Sangat buruk']];
export function gsiChartSvg(structure, surface, gsi) {
  const L = 130, top = 46, cw = 84, ch = 34, W = L + cw * 5 + 10, H = top + ch * 6 + 46;
  const head = GSI_COLS.map(([, t], c) => `<text x="${L + c * cw + cw / 2}" y="${top - 8}" text-anchor="middle" font-size="12" fill="${SUB}">${t}</text>`).join('');
  const cells = GSI_ROWS.map(([rid, rt], r) => `<text x="${L - 8}" y="${top + r * ch + 21}" text-anchor="end" font-size="12" fill="${TXT}">${rt}</text>`
    + GSI_COLS.map(([cid], c) => {
      const on = rid === structure && cid === surface;
      return `<rect data-cell="${rid}-${cid}" data-on="${on ? 1 : 0}" x="${L + c * cw + 1}" y="${top + r * ch + 1}" width="${cw - 2}" height="${ch - 2}" rx="4" fill="${on ? '#257de0' : '#eef0f4'}"/>
        ${on ? `<text x="${L + c * cw + cw / 2}" y="${top + r * ch + 22}" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">GSI ${gsi ?? '?'}</text>` : ''}`;
    }).join('')).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" ${FONT} role="img" aria-label="Posisi pada bagan GSI">
    <text x="${L}" y="16" font-size="12" fill="${SUB}">Kondisi permukaan bidang, makin ke kanan makin buruk</text>${head}${cells}
    <text x="10" y="${H - 14}" font-size="12" fill="${SUB}">Struktur massa batuan, makin ke bawah makin terganggu.</text></svg>`;
}

export function triaxialSvg(points, hb, mc) {
  const W = 560, H = 360, L = 56, B = 40, T = 16, PW = W - L - 16, PH = H - T - B;
  const xmax = Math.max(1, ...points.map((p) => p.s3)) * 1.15;
  const curve = (s3) => (hb ? s3 + hb.sigci * Math.sqrt(Math.max(0, (hb.mi * s3) / hb.sigci + 1)) : null);
  const k = mc ? (1 + Math.sin(mc.phi * R)) / (1 - Math.sin(mc.phi * R)) : 0, b = mc ? (2 * mc.c * Math.cos(mc.phi * R)) / (1 - Math.sin(mc.phi * R)) : 0;
  const ymax = Math.max(...points.map((p) => p.s1), hb ? curve(xmax) : 0, mc ? k * xmax + b : 0) * 1.08;
  const X = (v) => L + (v / xmax) * PW, Y = (v) => T + PH - (v / ymax) * PH;
  const nice = (m) => { const st = 10 ** Math.floor(Math.log10(m / 4)); return [1, 2, 5, 10].map((q) => q * st).find((q) => m / q <= 6); };
  const gx = nice(xmax), gy = nice(ymax);
  let grid = '';
  for (let v = 0; v <= xmax; v += gx) grid += `<line x1="${f(X(v))}" x2="${f(X(v))}" y1="${T}" y2="${T + PH}" stroke="${GRID}"/><text x="${f(X(v))}" y="${T + PH + 16}" text-anchor="middle" font-size="11" fill="${SUB}">${+v.toFixed(2)}</text>`;
  for (let v = 0; v <= ymax; v += gy) grid += `<line x1="${L}" x2="${L + PW}" y1="${f(Y(v))}" y2="${f(Y(v))}" stroke="${GRID}"/><text x="${L - 6}" y="${f(Y(v) + 4)}" text-anchor="end" font-size="11" fill="${SUB}">${+v.toFixed(1)}</text>`;
  const hbPath = hb ? `<path data-env="hb" d="M${Array.from({ length: 61 }, (_, i) => { const s3 = (xmax * i) / 60; return `${f(X(s3))},${f(Y(curve(s3)))}`; }).join(' L')}" fill="none" stroke="#257de0" stroke-width="2"/>` : '';
  const mcPath = mc ? `<path data-env="mc" d="M${f(X(0))},${f(Y(b))} L${f(X(xmax))},${f(Y(k * xmax + b))}" fill="none" stroke="#f47230" stroke-width="2" stroke-dasharray="6 4"/>` : '';
  const pts = points.map((p, i) => `<circle data-pt="${i}" cx="${f(X(p.s3))}" cy="${f(Y(p.s1))}" r="5" fill="${TXT}" stroke="#fff" stroke-width="2"><title>σ3 ${p.s3}, σ1 ${p.s1} MPa</title></circle>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H + 24}" ${FONT} role="img" aria-label="Hasil uji triaxial dan selubung keruntuhan">
    ${grid}${hbPath}${mcPath}${pts}
    <text x="${L + PW / 2}" y="${H - 6}" text-anchor="middle" font-size="12" fill="${SUB}">σ3, tegangan pengekang (MPa)</text>
    <text x="14" y="${T + PH / 2}" font-size="12" fill="${SUB}" transform="rotate(-90 14 ${T + PH / 2})" text-anchor="middle">σ1 (MPa)</text>
    <g font-size="12" fill="${TXT}"><line x1="${L}" x2="${L + 22}" y1="${H + 14}" y2="${H + 14}" stroke="#257de0" stroke-width="2"/><text x="${L + 28}" y="${H + 18}">Hoek-Brown batuan utuh</text>
    <line x1="${L + 200}" x2="${L + 222}" y1="${H + 14}" y2="${H + 14}" stroke="#f47230" stroke-width="2" stroke-dasharray="6 4"/><text x="${L + 228}" y="${H + 18}">Mohr-Coulomb</text>
    <circle cx="${L + 360}" cy="${H + 14}" r="4.5" fill="${TXT}"/><text x="${L + 370}" y="${H + 18}">titik uji</text></g></svg>`;
}
