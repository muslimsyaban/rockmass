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
