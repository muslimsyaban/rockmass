// "Olah data": the analysis workspace. PC-first layout: station list on the left, three visible steps per station.
import * as T from './tables.js';
import { analyzeStation } from './analysis.js';
import { roseSvg, stereoSvg, rmrBarsSvg, smrBarsSvg, kinStereoSvg, overviewSvg, CLASS_FILL, classScaleSvg, gsiChartSvg } from './charts.js';
import * as RT from './rating.js';
import { setColor } from './photo.js';
import { hbDefaults } from './hoekbrown.js';
import { setKey } from './sets.js';

const STEPS = [['set', 'Set kekar'], ['analisis', 'Analisis'], ['kesimpulan', 'Kesimpulan']];
const SECTIONS = [['temuan', 'A', 'Temuan'], ['analisis', 'B', 'Analisis'], ['potensi', 'C', 'Potensi'], ['rekomendasi', 'D', 'Rekomendasi']];
const lab = (list, id) => list.find((o) => o.id === id)?.label ?? '';
const kname = (k) => (k.kind === 'bidang' ? 'Longsoran bidang' : k.kind.charAt(0).toUpperCase() + k.kind.slice(1));
const measured = (s) => s.joints.filter((j) => j.dipDir != null && j.dip != null);
// Links always name the step, so applying sets does not jump the page to another step.
const stepFor = (r) => (r.missing.includes('Kelompokkan set dulu') ? 'set' : 'analisis');
const stLink = (s, r) => `#/olah/${encodeURIComponent(s.id)}/${stepFor(r)}`;

function status(s, r) {
  if (!measured(s).length) return ['muted', 'Belum ada kekar'];
  if (r.missing.includes('Kelompokkan set dulu')) return ['todo', 'Set belum'];
  if (!r.smr.min) return ['todo', 'Data kurang'];
  return ['ok', `SMR ${Math.round(r.smr.min.value)}, kelas ${r.smr.min.cls.label}`];
}

function sidebar(H, results, current) {
  const items = H.session.stations.map((s) => {
    const [cls, txt] = status(s, results.get(s.id));
    const info = [s.pit && `Pit ${s.pit}`, lab(T.LITHO, s.litho)].filter(Boolean).join(', ');
    return `<a class="side-st${s.id === current ? ' on' : ''}" href="${stLink(s, results.get(s.id))}"><b>${H.esc(s.id)}</b><small>${H.esc(info || 'Belum diisi')}</small><span class="tag ${cls}">${H.esc(txt)}</span></a>`;
  }).join('');
  return `<aside class="side">
    <a class="side-home${current ? '' : ' on'}" href="#/olah">Ringkasan sesi</a>
    <div class="side-h">Stasiun</div>${items || '<p class="foot">Belum ada stasiun.</p>'}
    <div class="side-actions">
      <label class="btn">Buka ZIP<input type="file" accept=".zip,application/zip" data-act-change="openZip" hidden></label>
      <button class="btn primary" data-act="export" ${H.session.stations.length ? '' : 'disabled'}>Ekspor ZIP</button>
      <p class="foot" id="exp-msg"></p>
    </div></aside>`;
}

function overview(H, results) {
  const ss = H.session.stations;
  if (!ss.length) {
    return `<div class="o-head"><h1>Olah data</h1><p>Belum ada data. Isi lewat Input data, atau buka file ZIP hasil ekspor dari tab.</p></div>`;
  }
  const rows = ss.map((s) => {
    const r = results.get(s.id);
    const pot = r.kin.filter((k) => k.potential).map((k) => `${kname(k)} ${k.sets.join(' x ')}`);
    const cls = (c) => (c ? `<span class="chip" style="--c:${CLASS_FILL[c]}">${c}</span>` : '');
    return `<tr class="go" data-act="go" data-href="${stLink(s, r)}">
      <td><b>${H.esc(s.id)}</b></td><td>${H.esc([s.pit, s.blok].filter(Boolean).join(' / ') || '-')}</td><td>${H.esc(lab(T.LITHO, s.litho) || '-')}</td>
      <td>${r.missing.includes('Kelompokkan set dulu') ? '<span class="tag todo">belum</span>' : r.sets.length}</td>
      <td>${r.rmr.ok ? `${r.rmr.value} ${cls(r.rmr.cls.label)}` : '-'}</td>
      <td>${r.smr.min ? `${H.fx(r.smr.min.value, 1)} ${cls(r.smr.min.cls.label)}` : '-'}</td>
      <td>${r.q.ok ? H.fx(r.q.value, 2) : '-'}</td>
      <td class="wrap">${H.esc(pot[0] ?? '-')}${pot.length > 1 ? ` <small>+${pot.length - 1}</small>` : ''}</td></tr>`;
  }).join('');
  const d = new Date(H.session.createdAt);
  return `<div class="o-head"><h1>Ringkasan sesi</h1><p>${d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}, ${ss.length} stasiun. Pilih stasiun di kiri untuk mengolah.</p></div>
    <div class="o-card"><h2>RMR dasar dan SMR terendah per stasiun</h2>${overviewSvg(ss.map((s) => ({ id: s.id, result: results.get(s.id) })))}</div>
    <div class="o-card"><h2>Tabel stasiun</h2><div class="tbl"><table class="o-table"><tr><th>Stasiun</th><th>Pit / Blok</th><th>Litologi</th><th>Set</th><th>RMR</th><th>SMR</th><th>Q</th><th>Potensi utama</th></tr>${rows}</table></div></div>`;
}

function stepNav(H, s, r, step) {
  const done = { set: !r.missing.includes('Kelompokkan set dulu'), analisis: !!r.smr.min, kesimpulan: !!s.summary?.edited };
  return `<nav class="steps">${STEPS.map(([k, name], i) =>
    `<a class="step${k === step ? ' on' : ''}${done[k] ? ' done' : ''}" href="#/olah/${encodeURIComponent(s.id)}/${k}"><span>${done[k] && k !== step ? '✓' : i + 1}</span>${name}</a>`).join('<i></i>')}</nav>`;
}

function stepSet(H, s, r) {
  const ms = measured(s);
  if (!ms.length) return `<div class="o-card"><p>Belum ada pengukuran kekar di stasiun ini. Isi lewat <a href="#/st/${encodeURIComponent(s.id)}">Input data</a>.</p></div>`;
  const prop = H.proposal?.stationId === s.id ? H.proposal.result : null;
  const setOf = (j) => prop?.sets.find((x) => x.members.includes(j.id))?.name ?? (prop?.random.includes(j.id) ? '' : j.set);
  const shown = prop ? { ...s, joints: s.joints.map((j) => ({ ...j, set: setOf(j) })) } : s;
  const grouped = s.joints.filter((j) => j.set).length;
  const panel = prop
    ? `<p class="lead">Usulan pengelompokan. Warna di stereonet sudah mengikuti usulan ini.</p>
       ${prop.sets.map((x) => `<div class="o-row"><span><i class="dot" style="background:${setColor(x.name)}"></i>${x.name}</span><span>${H.orientText(Math.round(x.dipDir) % 360, Math.round(x.dip))}, ${x.members.length} kekar</span></div>`).join('')}
       <div class="o-row"><span>Tidak masuk set</span><span>${prop.random.length} kekar</span></div>
       ${prop.sets.length ? '<div class="o-actions"><button class="btn primary" data-act="applySets">Terapkan set ini</button><button class="btn" data-act="cancelSets">Batal</button></div>'
        : '<p class="warn">Belum ada kelompok yang jelas. Tambah pengukuran, minimal 3 kekar searah.</p><div class="o-actions"><button class="btn" data-act="cancelSets">Tutup</button></div>'}`
    : `<p class="lead">${ms.length} kekar terukur, ${grouped} sudah punya set. Pengelompokan mencari kumpulan pole terpadat dalam jendela 20°, minimal 3 kekar.</p>
       <div class="o-actions"><button class="btn primary" data-act="cluster">Kelompokkan otomatis</button></div>
       <p class="foot">Set juga bisa diatur manual per kekar di tabel bawah. Bedding dan sesar otomatis menjadi set sendiri.</p>`;
  const names = [...new Set(s.joints.map((j) => j.set).filter(Boolean))].sort();
  const next = `J${Math.max(0, ...names.map((n) => Number(/^J(\d+)$/.exec(n)?.[1] || 0))) + 1}`;
  const opts = (cur) => ['', ...names, next].map((n) => `<option value="${H.esc(n)}"${n === cur ? ' selected' : ''}>${n || 'tanpa set'}${n === next ? ' (baru)' : ''}</option>`).join('');
  const rows = s.joints.map((j) => `<tr><td><i class="dot" style="background:${setColor(setKey(j))}"></i>${H.esc(j.no)}</td><td>${H.orientText(j.dipDir, j.dip) || '-'}</td>
    <td>${H.esc(lab(T.PLANE_TYPE, j.planeType))}</td><td>${H.esc(lab(T.SPACING, j.spacing))}</td><td>${H.esc(lab(T.INFILLING, j.infilling))}</td>
    <td><select class="o-select" data-act-change="setJoint" data-id="${j.id}">${opts(j.set)}</select></td></tr>`).join('');
  return `<div class="o-grid">
      <div class="o-card"><h2>Stereonet dan roset</h2><div class="o-charts">${stereoSvg(shown)}${roseSvg(shown)}</div></div>
      <div class="o-card"><h2>Pengelompokan set</h2>${panel}</div></div>
    <div class="o-card"><h2>Daftar kekar</h2><div class="tbl"><table class="o-table"><tr><th>No</th><th>Orientasi</th><th>Jenis</th><th>Spasi</th><th>Infilling</th><th>Set</th></tr>${rows}</table></div></div>
    <div class="o-next"><a class="btn primary" href="#/olah/${encodeURIComponent(s.id)}/analisis">Lanjut ke Analisis</a></div>`;
}

// Plain-language reading of each index, for readers who are not geotechnical engineers.
function scales(H, s, r) {
  const block = (title, svg, text) => `<div class="sc"><h3>${title}</h3>${svg}<p>${text}</p></div>`;
  const parts = [];
  if (r.rmr.ok) parts.push(block('RMR dasar, kualitas massa batuan', classScaleSvg('rmr', r.rmr.value),
    `Skala 0-100, makin tinggi makin baik. Nilai ${r.rmr.value} berarti massa batuan ${r.rmr.cls.desc.toLowerCase()} (kelas ${r.rmr.cls.label}). RMR belum memperhitungkan arah lereng.`));
  if (r.smr.min) {
    const m = r.smr.min;
    parts.push(block('SMR, kestabilan lereng', classScaleSvg('smr', m.value),
      `SMR adalah RMR yang dikoreksi dengan arah lereng dan metode penggalian. Nilai terendah ${H.fx(m.value, 1)} ada pada ${H.esc(m.name)} (${m.mode}): ${m.cls.stability.toLowerCase()}. Jenis keruntuhan yang umum di kelas ini: ${m.cls.failure.toLowerCase()}.`));
  }
  if (r.q.ok) parts.push(block('Q (Barton), kualitas massa batuan', classScaleSvg('q', r.q.value),
    `Skala logaritmik, makin tinggi makin baik. Nilai ${H.fx(r.q.value, 2)} termasuk ${r.q.cls.label.toLowerCase()}.`));
  if (s.gsiStructure && s.gsiSurface) parts.push(block('Posisi pada bagan GSI', gsiChartSvg(s.gsiStructure, s.gsiSurface, s.gsi),
    'Kotak biru adalah struktur dan kondisi permukaan yang dipilih di lapangan.'));
  return parts.length ? `<div class="o-card"><h2>Posisi pada skala klasifikasi</h2><div class="sc-grid">${parts.join('')}</div></div>` : '';
}

const STATUS = { I: 'good', II: 'good', III: 'warning', IV: 'critical', V: 'critical' };
const STATUS_TXT = { good: 'Stabil', warning: 'Stabil sebagian', critical: 'Tidak stabil' };
const STATUS_ICON = {
  good: '<path d="M6 12 L10 16 L18 8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
  warning: '<path d="M12 6 V13 M12 17 V17.5" stroke="#191919" stroke-width="3" stroke-linecap="round"/>',
  critical: '<path d="M8 8 L16 16 M16 8 L8 16" stroke="#fff" stroke-width="3" stroke-linecap="round"/>',
};

function plainSummary(H, s, r) {
  if (!r.smr.min) return '';
  const st = STATUS[r.smr.min.cls.label];
  const pot = r.kin.filter((k) => k.potential);
  const support = RT.ROMANA_SUPPORT.rows.filter((b) => { const v = Math.min(100, Math.max(10, r.smr.min.value)); return v >= b.smin && v <= b.smax; });
  return `<div class="o-card plain"><div class="plain-head"><svg class="st-ico ${st}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12"/>${STATUS_ICON[st]}</svg>
      <div><span>Ringkasan sederhana</span><b>Lereng ${H.esc(s.id)}: ${STATUS_TXT[st]}</b></div></div>
    <div class="sc-mini">${classScaleSvg('smr', r.smr.min.value)}</div>
    <ul>
      <li><b>Kualitas batuan:</b> ${r.rmr.ok ? `RMR ${r.rmr.value}, ${r.rmr.cls.desc.toLowerCase()}.` : 'belum lengkap.'}</li>
      <li><b>Yang perlu diwaspadai:</b> ${pot.length ? H.esc(pot.map((k) => `${k.kind === 'bidang' ? 'longsoran bidang' : k.kind} pada ${k.sets.join(' dan ')}`).join('; ')) : 'tidak ada mekanisme longsoran yang memenuhi kriteria kinematik.'}</li>
      <li><b>Tindakan awal (Romana):</b> ${H.esc(support.map((b) => b.label.toLowerCase()).join('; ') || '-')}.</li>
    </ul></div>`;
}

function stepAnalisis(H, s, r) {
  if (r.missing.includes('Kelompokkan set dulu')) {
    return `<div class="o-card"><p class="lead">Set kekar belum dikelompokkan, jadi analisis belum bisa dihitung.</p><div class="o-actions"><a class="btn primary" href="#/olah/${encodeURIComponent(s.id)}/set">Ke langkah 1: Set kekar</a></div></div>`;
  }
  const a = s.analysis || {};
  const d = hbDefaults(s, {});
  const chip = (c) => (c ? `<span class="chip" style="--c:${CLASS_FILL[c]}">Kelas ${c}</span>` : '');
  const card = (key, title, val, sub, c) => `<div class="o-kpi" data-card="${key}"><span>${title}</span><b class="card-val">${val}</b><small>${chip(c)} ${H.esc(sub)}</small></div>`;
  const kpis = `<div class="o-kpis">
    ${card('rmr', 'RMR dasar', r.rmr.ok ? r.rmr.value : '-', r.rmr.ok ? r.rmr.cls.desc : 'data kurang', r.rmr.ok && r.rmr.cls.label)}
    ${card('smr', 'SMR terendah', r.smr.min ? H.fx(r.smr.min.value, 1) : '-', r.smr.min ? `${r.smr.min.name}, ${r.smr.min.mode}` : 'data kurang', r.smr.min?.cls.label)}
    ${card('q', 'Q (Barton)', r.q.ok ? H.fx(r.q.value, 2) : '-', r.q.ok ? r.q.cls.label : 'data kurang')}
    ${card('gsi', 'GSI', s.gsi ?? '-', r.hb ? `mb ${r.hb.mb.toFixed(2)}, s ${r.hb.s.toExponential(1)}, a ${r.hb.a.toFixed(3)}` : 'Hoek-Brown: data kurang')}</div>`;
  const an = (f, label, min, max, def, u = '') => `<label class="o-param"><span>${label}</span><input type="number" inputmode="decimal" step="any" data-obj="an" data-field="${f}" data-min="${min}" data-max="${max}" placeholder="${def ?? 'isi'}" value="${a[f] ?? ''}">${u}</label>`;
  const params = `<div class="o-card"><h2>Parameter analisis</h2>
    ${an('phi', 'Sudut gesek bidang', 0, 60, 30, '°')}${an('lateral', 'Batas lateral', 0, 90, 20, '°')}${an('srf', 'SRF (Q)', 0.1, 100, 2.5)}
    ${an('mi', 'mi Hoek-Brown', 1, 40, d.mi)}${an('D', 'Faktor D', 0, 1, d.D)}
    <p class="foot">Kosong = default (angka abu-abu), ditandai asumsi di kesimpulan.</p></div>`;
  const pot = r.kin.filter((k) => k.potential), no = r.kin.filter((k) => !k.potential);
  const krow = (k) => `<div class="o-kin${k.potential ? ' pot' : ''}"><b>${kname(k)}, ${H.esc(k.sets.join(' x '))}</b><small>${H.esc(k.reason)}</small></div>`;
  const kin = `<div class="o-card" data-group="kinematik"><h2>Kinematik</h2><div class="o-kin-grid"><div>${kinStereoSvg(s, r)}</div>
    <div><div class="pot">${pot.map(krow).join('') || '<p class="lead">Tidak ada mekanisme yang memenuhi kriteria.</p>'}</div>
    ${no.length ? `<details><summary>Tidak berpotensi (${no.length})</summary>${no.map(krow).join('')}</details>` : ''}</div></div></div>`;
  const charts = `<div class="o-grid">
    ${r.rmr.ok ? `<div class="o-card"><h2>Rating RMR per parameter</h2>${rmrBarsSvg(r.rmr)}</div>` : ''}
    ${r.smr.items.length ? `<div class="o-card"><h2>SMR per set dan baji</h2>${smrBarsSvg(r.smr)}</div>` : ''}</div>`;
  return `${kpis}${r.missing.length ? `<div class="notice">Data kurang: ${H.esc(r.missing.join(', '))}</div>` : ''}
    ${scales(H, s, r)}
    <div class="o-grid side-narrow">${params}${kin}</div>${charts}
    <div class="o-card"><h2>Rincian perhitungan</h2>${H.rincian(r)}</div>
    <div class="o-next"><a class="btn primary" href="#/olah/${encodeURIComponent(s.id)}/kesimpulan">Lanjut ke Kesimpulan</a></div>`;
}

function stepKesimpulan(H, s, r) {
  if (r.missing.includes('Kelompokkan set dulu')) return stepAnalisis(H, s, r);
  const c = H.conclusionFor(s, r);
  const stale = s.summary?.edited && s.summary.hash !== r.inputHash;
  const edit = SECTIONS.map(([k, L, name]) => `<label class="o-sec"><span>${L}. ${name}</span><textarea data-act-change="summary" data-sec="${k}" rows="${Math.max(3, (c[k] || []).length * 2 + 1)}">${H.esc((c[k] || []).join('\n'))}</textarea></label>`).join('');
  const prev = SECTIONS.map(([k, L, name]) => `<h3>${L}. ${name}</h3>${(c[k] || []).map((t, i) => `<p><b>${L}.${i + 1}</b> ${H.ital(t)}</p>`).join('') || '<p class="foot">-</p>'}`).join('');
  return `${plainSummary(H, s, r)}${stale ? '<div class="notice">Hitungan berubah setelah teks diubah. <button class="btn small" data-act="regen">Perbarui dari hitungan</button></div>' : ''}
    <div class="o-grid" data-group="kesimpulan">
      <div class="o-card"><h2>Ubah teks</h2><p class="foot">Satu poin per baris. Teks yang sudah diubah tidak ditimpa otomatis.</p>${edit}
        <div class="o-actions"><button class="btn" data-act="regen">Buat ulang dari hitungan</button></div></div>
      <div class="o-card conc"><h2>Pratinjau</h2>${prev}<div class="o-actions"><button class="btn primary" data-act="copyConclusion">Salin teks</button></div><p class="foot" id="copy-msg"></p></div>
    </div>`;
}

export function olahView(hash, H) {
  const results = new Map(H.session.stations.map((s) => [s.id, analyzeStation(s)]));
  const m = hash.match(/^\/olah(?:\/([^/]+))?(?:\/(set|analisis|kesimpulan))?$/);
  let id = null;
  try { id = m?.[1] && decodeURIComponent(m[1]); } catch { /* bad link */ }
  const s = id && H.session.stations.find((x) => x.id === id);
  if (!s) {
    H.setBar('Olah data', '#/', '‹ Menu');
    return `<div class="olah">${sidebar(H, results, null)}<section class="o-main">${overview(H, results)}</section></div>`;
  }
  const r = results.get(s.id);
  const step = m[2] || stepFor(r);
  H.setBar(`Olah ${s.id}`, '#/olah', '‹ Ringkasan');
  const info = [s.pit && `Pit ${s.pit}`, s.blok && `Blok ${s.blok}`, lab(T.LITHO, s.litho),
    s.slopeDipDir != null && `lereng ${H.orientText(s.slopeDipDir, s.slopeDip)}`, s.slopeHeight && `tinggi ${s.slopeHeight} m`].filter(Boolean).join(', ');
  const body = { set: stepSet, analisis: stepAnalisis, kesimpulan: stepKesimpulan }[step](H, s, r);
  return `<div class="olah">${sidebar(H, results, s.id)}<section class="o-main">
    <div class="o-head row"><div><h1>${H.esc(s.id)}</h1><p>${H.esc(info || 'Data lapangan belum lengkap')}</p></div><a class="btn" href="#/st/${encodeURIComponent(s.id)}">Ubah data lapangan</a></div>
    ${stepNav(H, s, r, step)}${body}</section></div>`;
}
