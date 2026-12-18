import * as T from './tables.js';
import { newSession, addStation, addJoint, autoLiteratureUcs, removeStation, removeJoint, uid } from './model.js';
import { parseOrientation, formatOrientation } from './orientation.js';
import { buildZip, exportFileName, readZip } from './export.js';
import { clusterSets } from './structure.js';
import { roseSvg, stereoSvg, stationChartSvg } from './charts.js';
import { compressImage, renderAnnotated, mountEditor, setColor } from './photo.js';
import * as store from './store.js';
import * as RT from './rating.js';
import { olahView } from './olah.js';
import { calcView, calcInput, calcAddRow } from './calc.js';
import { applyCal } from './sensor.js';
import { ukurView, startSensor, stopSensor, takeReading, beep, loadCal, saveCal, calibrate } from './ukur.js';
import { analyzeStation } from './analysis.js';
import { buildConclusion, ITALIC_TERMS, saveSummaryEdit } from './conclusion.js';
import { hbDefaults } from './hoekbrown.js';

const $ = (id) => document.getElementById(id);
const view = $('view');
let session, editor = null, notice = '', saveFailed = false, proposal = null;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = () => session.settings.orientFormat;
const lab = (list, id) => list.find((o) => o.id === id)?.label ?? '';
const station = (id) => session.stations.find((s) => s.id === id);
const orientText = (d, p) => (d == null ? '' : formatOrientation(d, p, fmt()));

// ---------- saving ----------
let saveTimer;
function touched() {
  session.exported = false;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 300);
  showStatus();
}
function saveNow() {
  clearTimeout(saveTimer);
  session.rev = Date.now(); // lets a second open copy notice it is stale
  return store.saveSession(session).then(() => { saveFailed = false; showStatus(); }, () => { saveFailed = true; showStatus(); });
}
function showStatus() {
  const st = $('status');
  if (saveFailed) { st.textContent = 'Gagal menyimpan, segera ekspor'; st.className = 'status bad'; return; }
  st.textContent = session.exported ? 'Sudah diekspor' : 'Belum diekspor';
  st.className = 'status' + (session.exported ? '' : ' warn');
}
document.addEventListener('visibilitychange', async () => {
  if (!session) return;
  if (document.hidden) { document.activeElement?.blur?.(); saveNow(); return; } // Android may kill the tab now
  const stored = await store.loadSession();
  if (stored && (stored.rev || 0) > (session.rev || 0)) { session = stored; rerender(); }
});

function toast(text) {
  let el = $('toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; document.body.append(el); }
  el.textContent = text; el.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 3000);
}

// ---------- building blocks ----------
function setBar(title, back = '', backLabel = '') {
  $('title').textContent = title;
  const b = $('back'); b.textContent = backLabel; b.href = back || '#/';
}
const group = (title, inner, foot = '') =>
  `<section class="grp">${title ? `<h2>${title}</h2>` : ''}<div class="card">${inner}</div>${foot}</section>`;
const cell = (label, control) => `<label class="cell"><span class="lbl">${label}</span>${control}</label>`;
const block = (label, inner) => `<div class="cell block"><span class="lbl">${label}</span>${inner}</div>`;
// Block with an "i" button that shows the class definitions and their source.
const blockI = (label, key, inner) => `<div class="cell block"><span class="lbl">${label} <button type="button" class="info" data-act="info" data-key="${key}" aria-label="Keterangan ${label}">i</button></span><div class="infobox" data-info="${key}" hidden></div>${inner}</div>`;
const unit = (u) => `<span class="unit">${u}</span>`;
const num = (obj, f, v, min, max, ph = '') =>
  `<input type="number" inputmode="decimal" step="any" data-obj="${obj}" data-field="${f}" data-min="${min}" data-max="${max}" placeholder="${ph}" value="${v ?? ''}">`;
const txt = (obj, f, v, ph = '') => `<input type="text" data-obj="${obj}" data-field="${f}" placeholder="${ph}" value="${esc(v)}">`;

function choice(obj, field, list, cur) {
  const short = list.length <= 7 && list.every((o) => o.label.length <= 14);
  const b = (o) => `<button type="button" class="${o.id === cur ? 'on' : ''}" data-act="pick" data-obj="${obj}" data-field="${field}" data-val="${esc(o.id)}">${esc(o.label)}</button>`;
  return `<div class="${short ? 'seg' : 'pick'}">${list.map(b).join('')}</div>`;
}

function orient(obj, kind, label, dipDir, dip) {
  const [a, b] = dipDir == null ? ['', ''] : formatOrientation(dipDir, dip, fmt()).split('/');
  const az = fmt() === 'strike' ? 'strike' : 'dip dir';
  return `<div class="cell"><span class="lbl">${label}</span><span class="orient">
    <input inputmode="decimal" aria-label="${az}" placeholder="${az}" data-orient="${obj}" data-kind="${kind}" data-part="a" value="${a}">
    ${unit('/')}
    <input inputmode="decimal" aria-label="dip" placeholder="dip" data-orient="${obj}" data-kind="${kind}" data-part="b" value="${b}">
  </span></div><div class="msg" id="msg-${kind}"></div>`;
}

// ---------- screens ----------
function home() {
  setBar('Input data', '#/', '‹ Menu');
  const d = new Date(session.createdAt);
  const items = session.stations.map((s) => {
    const info = [s.pit && `Pit ${s.pit}`, s.blok && `Blok ${s.blok}`, lab(T.LITHO, s.litho)].filter(Boolean).join(', ');
    return `<a href="#/st/${encodeURIComponent(s.id)}"><div class="main"><b>${esc(s.id)}</b><small>${esc(info || 'Belum diisi')}</small></div>
      <div class="side">${orientText(s.slopeDipDir, s.slopeDip)}<small>${s.joints.length} kekar, ${s.photos.length} foto</small></div><span class="chev">›</span></a>`;
  }).join('');
  return `<div class="head"><h1>Sesi ${d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</h1>
    <p>${session.stations.length} stasiun, format ${fmt() === 'strike' ? 'strike/dip' : 'dip direction/dip'}</p></div>
  ${notice ? `<div class="notice">${esc(notice)}</div>` : ''}
  <div class="btns"><button class="btn primary" data-act="newStation">Tambah stasiun</button></div>
  ${group('Stasiun', `<div class="list">${items || '<div class="empty">Belum ada stasiun</div>'}</div>`)}
  <div class="btns two"><button class="btn" data-act="export" ${session.stations.length ? '' : 'disabled'}>Ekspor ZIP</button>
    <label class="btn">Buka ZIP<input type="file" accept=".zip,application/zip" data-act-change="openZip" hidden></label></div>
  <div class="btns"><a class="btn" href="#/set">Pengaturan</a></div>
  <p class="foot" id="exp-msg"></p>
  <div class="btns"><button class="btn danger" data-act="newSession">Sesi baru</button></div>`;
}

function gsiGrid(s) {
  const head = T.GSI_SURFACE.map((c) => `<th>${c.label}</th>`).join('');
  const body = T.GSI_STRUCTURE.map((r) => `<tr><th class="r">${r.label}</th>${T.GSI_SURFACE.map((c) => {
    const on = s.gsiStructure === r.id && s.gsiSurface === c.id;
    return `<td><button class="${on ? 'on' : ''}" data-act="gsi" data-r="${r.id}" data-c="${c.id}" aria-label="${r.label}, ${c.label}">${on ? '✓' : ''}</button></td>`;
  }).join('')}</tr>`).join('');
  return `<div class="tbl"><table class="gsi"><tr><th></th>${head}</tr>${body}</table></div>`;
}

// Station page: joints first (field work), the rest behind tiles that open one section each.
function stSections(s) {
  const lit = T.LITHO_UCS.find((l) => l.litho === s.litho);
  const ucsUsed = s.ucs.value == null ? 'UCS belum ada nilai' :
    `UCS dipakai ${s.ucs.value} MPa (${s.ucs.source}${s.ucs.source === 'literatur' && lit ? `, asumsi dari ${esc(lit.source)}` : ''})`;
  const strength = T.STRENGTH.map((o) => ({ id: o.id, label: `${o.id}  ${o.max ? `${o.min}-${o.max}` : `>${o.min}`}` }));
  const thumbs = s.photos.map((p) => `<a href="#/st/${encodeURIComponent(s.id)}/foto/${p.id}"><img data-thumb="${p.thumbKey || p.blobKey}" alt="Foto ${p.id}">${p.id}, ${p.lines.length} garis</a>`).join('');
  const nOri = s.joints.filter((j) => j.dipDir != null && j.dip != null).length;
  const join = (...a) => a.filter((x) => x != null && x !== '').join(', ');
  return {
    lokasi: ['Lokasi', join(s.pit && `Pit ${s.pit}`, s.blok, s.lat != null && 'GPS'),
      group('', cell('ID stasiun', txt('st', 'id', s.id)) + '<div class="msg" id="id-msg"></div>'
        + block('Pit', choice('st', 'pit', [{ id: 'Utara', label: 'Utara' }, { id: 'Selatan', label: 'Selatan' }], s.pit))
        + cell('Blok', txt('st', 'blok', s.blok, 'contoh B2'))
        + cell('Latitude', num('st', 'lat', s.lat, -90, 90)) + cell('Longitude', num('st', 'lon', s.lon, -180, 180))
        + '<button class="rowbtn" data-act="gps">Ambil GPS</button>',
      `<p class="foot" id="gps-msg">${s.gpsAcc != null ? `Akurasi GPS ${Math.round(s.gpsAcc)} m` : ''}</p>`)],
    lereng: ['Lereng', join(orientText(s.slopeDipDir, s.slopeDip), s.slopeHeight != null && `${s.slopeHeight} m`),
      group('', orient('st', 'slope', 'Orientasi', s.slopeDipDir, s.slopeDip)
        + cell('Tinggi', num('st', 'slopeHeight', s.slopeHeight, 0, 1000) + unit('m'))
        + block('Jenis lereng', choice('st', 'slopeType', T.SLOPE_TYPE, s.slopeType))
        + blockI('Metode penggalian', 'SMR_F4', choice('st', 'excavation', T.EXCAVATION, s.excavation)))],
    material: ['Litologi', join(lab(T.LITHO, s.litho), s.weathering),
      group('', block('Litologi', choice('st', 'litho', T.LITHO, s.litho))
        + cell('Keterangan', txt('st', 'lithoNote', s.lithoNote, 'opsional'))
        + block('Pelapukan', choice('st', 'weathering', T.WEATHERING, s.weathering)))],
    kekuatan: ['Kekuatan', join(s.strength, s.ucs.value != null && `UCS ${s.ucs.value} MPa`),
      group('', blockI('Kelas kekuatan, uji palu dan pisau (MPa)', 'STRENGTH', choice('st', 'strength', strength, s.strength))
        + `<div class="msg ok">${esc(lab(T.STRENGTH, s.strength))}</div>`
        + cell('UCS', `<input type="number" inputmode="decimal" step="any" data-act-change="ucs" value="${s.ucs.source === 'literatur' ? '' : s.ucs.value ?? ''}">${unit('MPa')}`)
        + cell('Sumber UCS', `<select data-act-change="ucsSrc"><option value="estimasi" ${s.ucs.source === 'estimasi' ? 'selected' : ''}>Estimasi</option><option value="lab" ${s.ucs.source === 'lab' ? 'selected' : ''}>Lab atau data bor</option></select>`)
        + cell('PLI Is50', num('st', 'pli', s.pli, 0, 20) + unit('MPa')) + cell('Schmidt hammer', num('st', 'schmidt', s.schmidt, 0, 100) + unit('R')),
      `<p class="foot">${ucsUsed}</p>`)],
    massa: ['RQD, air', join(s.rqd != null && `RQD ${s.rqd}%`, s.jv != null && `Jv ${s.jv}`, lab(T.WATER, s.water)),
      group('', cell('RQD', num('st', 'rqd', s.rqd, 0, 100) + unit('%')) + cell('Jv', num('st', 'jv', s.jv, 0, 200) + unit('kekar/m³'))
        + blockI('Air tanah', 'RMR_WATER', choice('st', 'water', T.WATER, s.water)))],
    gsi: ['GSI', s.gsi != null ? `GSI ${s.gsi}` : '',
      group('', block('Struktur dan kondisi permukaan', gsiGrid(s)) + cell('Nilai GSI', num('st', 'gsi', s.gsi, 0, 100))
        + block('Batuan heterogen (Marinos dan Hoek)', choice('st', 'gsiHetero', T.GSI_HETERO, s.gsiHetero)))],
    roset: ['Roset', nOri ? `${nOri} kekar terukur` : '', structureGroup(s)],
    foto: ['Foto', s.photos.length ? `${s.photos.length} foto` : '',
      group('', `<div class="thumbs">${thumbs}</div>
        <label class="rowbtn">Ambil foto<input type="file" accept="image/*" capture="environment" data-act-change="photo" hidden></label>
        <label class="rowbtn">Pilih dari galeri<input type="file" accept="image/*" data-act-change="photo" hidden></label>`, '<p class="foot" id="photo-msg"></p>')],
    catatan: ['Catatan', s.note ? (s.note.length > 28 ? `${s.note.slice(0, 28)}...` : s.note) : '',
      group('', `<textarea data-obj="st" data-field="note" placeholder="Catatan lapangan">${esc(s.note)}</textarea>`)],
  };
}

function stationView(s) {
  setBar(s.id, '#/input', '‹ Input');
  const href = `#/st/${encodeURIComponent(s.id)}`;
  const rows = s.joints.map((j) => `<tr class="go" data-act="go" data-href="${href}/j/${j.id}">
    <td><span class="dot" style="background:${setColor(j.set)}"></span>${esc(j.no)}</td><td>${orientText(j.dipDir, j.dip) || '-'}</td>
    <td>${lab(T.SPACING, j.spacing)}</td><td>${lab(T.PERSISTENCE, j.persistence)}</td><td>${lab(T.APERTURE, j.aperture)}</td>
    <td>${lab(T.INFILLING, j.infilling)}</td><td>${esc(j.set)}</td><td><button class="copy" data-act="copyJoint" data-id="${j.id}">Salin</button></td></tr>`).join('');
  const tiles = Object.entries(stSections(s)).map(([k, [title, sum]]) =>
    `<a class="st-tile${sum ? ' done' : ''}" href="${href}/b/${k}"><b>${title}</b><span>${esc(sum) || 'Belum diisi'}</span></a>`).join('');
  return `
  <div class="btns two ukur-btns"><a class="btn primary" href="${href}/ukur">Ukur pakai sensor HP</a><button class="btn" data-act="newJoint">Tambah kekar manual</button></div>
  <div class="joints">${group(`Kekar (${s.joints.length})`, `<div class="tbl"><table><tr><th>No</th><th>${fmt() === 'strike' ? 'Strike/dip' : 'Dip dir/dip'}</th><th>Spasi</th><th>Persistensi</th><th>Bukaan</th><th>Infilling</th><th>Set</th><th></th></tr>
    ${rows || '<tr><td colspan="8" class="empty">Belum ada kekar. Ukur dulu, data lain bisa diisi nanti.</td></tr>'}</table></div>`)}</div>
  <section class="grp"><h2>Data stasiun</h2><div class="st-tiles">${tiles}</div></section>
  <div class="btns"><a class="btn primary" href="#/olah/${encodeURIComponent(s.id)}/set">Buka di Olah data</a>
    <button class="btn danger" data-act="delStation">Hapus stasiun</button></div>`;
}

function sectionView(s, key) {
  const [title, , body] = stSections(s)[key];
  const href = `#/st/${encodeURIComponent(s.id)}`;
  setBar(title, href, `‹ ${s.id}`);
  return `${body}<div class="btns"><a class="btn primary" href="${href}">Selesai</a></div>`;
}

function structureGroup(s) {
  const n = s.joints.filter((j) => j.dipDir != null && j.dip != null).length;
  if (!n) return group('Roset dan stereonet', '<div class="empty">Isi orientasi kekar untuk melihat roset dan stereonet</div>');
  const prop = proposal?.stationId === s.id ? proposal.result : null;
  const setOf = (j) => prop?.sets.find((x) => x.members.includes(j.id))?.name ?? (prop?.random.includes(j.id) ? '' : j.set);
  const shown = prop ? { ...s, joints: s.joints.map((j) => ({ ...j, set: setOf(j) })) } : s;
  let body = `<div class="charts">${roseSvg(shown)}${stereoSvg(shown)}</div>`;
  if (prop) {
    body += prop.sets.length
      ? prop.sets.map((x) => `<div class="cell"><span class="lbl"><span class="dot" style="background:${setColor(x.name)}"></span>${x.name}</span><span class="val">${orientText(Math.round(x.dipDir) % 360, Math.round(x.dip))}, ${x.members.length} kekar</span></div>`).join('')
        + `<div class="cell"><span class="lbl">Tidak masuk set</span><span class="val">${prop.random.length} kekar</span></div>`
        + '<button class="rowbtn" data-act="applySets">Terapkan set ini</button><button class="rowbtn" data-act="cancelSets">Batal</button>'
      : '<div class="msg ok">Belum ada kelompok yang jelas. Tambah pengukuran, minimal 3 kekar searah.</div><button class="rowbtn" data-act="cancelSets">Tutup</button>';
  } else body += '<button class="rowbtn" data-act="cluster">Kelompokkan set otomatis</button>';
  return group('Roset dan stereonet', body,
    `<p class="foot">${n} kekar terukur. Set dicari dari kumpulan pole terpadat dalam jendela 20°, minimal 3 kekar. Garis putus-putus adalah bidang lereng.</p>`);
}

function jointView(s, j) {
  setBar(`Kekar ${j.no}`, `#/st/${encodeURIComponent(s.id)}`, `‹ ${s.id}`);
  return `
  ${group('Bidang', orient('j', 'joint', 'Orientasi', j.dipDir, j.dip)
    + block('Jenis bidang', choice('j', 'planeType', T.PLANE_TYPE, j.planeType))
    + cell('Set', txt('j', 'set', j.set, 'opsional')),
    '<p class="foot">Set boleh dikosongkan, diisi setelah data dikelompokkan dari diagram roset.</p>')}
  ${group('Kondisi', blockI('Spasi', 'RMR_SPACING', choice('j', 'spacing', T.SPACING, j.spacing))
    + blockI('Persistensi', 'RMR_PERSISTENCE', choice('j', 'persistence', T.PERSISTENCE, j.persistence))
    + blockI('Bukaan', 'RMR_APERTURE', choice('j', 'aperture', T.APERTURE, j.aperture))
    + blockI('Kekasaran', 'RMR_ROUGHNESS', choice('j', 'roughness', T.ROUGHNESS, j.roughness)) + cell('JRC', num('j', 'jrc', j.jrc, 0, 20))
    + blockI('Infilling', 'RMR_INFILLING', choice('j', 'infilling', T.INFILLING, j.infilling)) + cell('Jenis isian', txt('j', 'infillType', j.infillType, 'contoh lempung'))
    + blockI('Pelapukan dinding', 'RMR_WEATHERING', choice('j', 'weathering', T.WEATHERING.slice(0, 5), j.weathering))
    + blockI('Air', 'RMR_WATER', choice('j', 'water', T.WATER, j.water)))}
  ${group('Q-system', blockI('Jr', 'Q_JR', choice('j', 'jr', T.JR, j.jr)) + blockI('Ja', 'Q_JA', choice('j', 'ja', T.JA, j.ja)))}
  ${group('Catatan', cell('Catatan', txt('j', 'note', j.note, 'opsional')))}
  <div class="btns">
    <a class="btn primary" href="#/st/${encodeURIComponent(s.id)}">Selesai</a>
    <button class="btn" data-act="copyJoint" data-id="${j.id}">Salin ke kekar baru</button>
    <button class="btn danger" data-act="delJoint">Hapus kekar</button>
  </div>`;
}

async function fillStorage() {
  const mb = (b) => `${(b / 1048576).toFixed(b < 1048576 * 10 ? 1 : 0)} MB`;
  const est = await navigator.storage?.estimate?.().catch(() => null);
  const persisted = await navigator.storage?.persisted?.().catch(() => null);
  const set = (id, t) => { const el = $(id); if (el) el.textContent = t; };
  set('st-used', est ? mb(est.usage) : 'tidak diketahui');
  set('st-quota', est ? mb(est.quota) : 'tidak diketahui');
  set('st-persist', persisted == null ? 'tidak diketahui' : persisted ? 'Aktif' : 'Belum aktif');
}

function settingsView() {
  setBar('Pengaturan', lastHome, '‹ Kembali');
  return `${group('Orientasi', cell('Format', `<select data-act-change="orientFormat">
      <option value="dipdir" ${fmt() === 'dipdir' ? 'selected' : ''}>Dip direction/dip</option>
      <option value="strike" ${fmt() === 'strike' ? 'selected' : ''}>Strike/dip (right-hand rule)</option></select>`),
    '<p class="foot">Data selalu disimpan sebagai dip direction/dip. Format ini hanya mengubah isian dan tampilan.</p>')}
  ${calGroup()}
  ${group('Penyimpanan di perangkat', '<div class="cell"><span class="lbl">Terpakai</span><span class="val" id="st-used">...</span></div>'
    + '<div class="cell"><span class="lbl">Batas dari browser</span><span class="val" id="st-quota">...</span></div>'
    + '<div class="cell"><span class="lbl">Penyimpanan permanen</span><span class="val" id="st-persist">...</span></div>',
    '<p class="foot">Tanpa penyimpanan permanen, browser boleh menghapus data saat memori perangkat hampir penuh. Ekspor ZIP tiap selesai lapangan.</p>')}
  ${group('Sumber tabel', T.SOURCES.map((s) => `<div class="cell" style="font-size:14px">${esc(s)}</div>`).join(''))}
  <div class="btns"><a class="btn" href="#/metode">Metode dan referensi</a></div>
  <p class="foot">Versi 2.0</p>`;
}

function calGroup() {
  const cal = loadCal(), sg = (x) => `${x > 0 ? '+' : ''}${Math.round(x * 10) / 10}°`;
  const az = fmt() === 'strike' ? 'strike' : 'dip dir';
  return group('Kalibrasi kompas HP', `<div class="cell"><span class="lbl">Bacaan sensor, tanpa koreksi</span><span class="val" id="cal-live">-</span></div>
    <div class="cell"><span class="lbl">Kompas manual</span><span class="orient"><input id="cal-a" inputmode="decimal" placeholder="${az}" aria-label="${az} kompas manual">${unit('/')}<input id="cal-b" inputmode="decimal" placeholder="dip" aria-label="dip kompas manual"></span></div>
    <div class="msg" id="cal-msg"></div>
    <button class="rowbtn" data-act="calStart">1. Baca sensor</button><button class="rowbtn" data-act="calSave">2. Simpan koreksi</button>${cal ? '<button class="rowbtn danger" data-act="calClear">Hapus koreksi</button>' : ''}`,
  `<p class="foot">${cal ? `Koreksi aktif: dip direction ${sg(cal.dDir)}, dip ${sg(cal.dDip)}.` : 'Belum ada koreksi.'} Ukur satu bidang yang rata dengan kompas manual, tempel HP di bidang yang sama, tunggu angka diam, isi angka kompas, lalu simpan. Koreksi disimpan di HP ini saja; ulangi kalau ganti HP atau lokasi.</p>`);
}

// Measure page: Android starts reading right away; iOS needs the first tap to ask permission.
let ukurLast = [];
function bindUkur(s) {
  ukurLast = ukurLast.filter((x) => s.joints.some((j) => j.id === x.id));
  const pad = $('ukur-pad'), val = $('ukur-val'), st = $('ukur-st'), msg = $('ukur-msg');
  let started = false;
  const live = (m) => {
    if (m.error) { msg.textContent = m.error; return; }
    if (m.dipDir == null) return;
    const c = applyCalShown(m);
    val.textContent = formatOrientation(c.dipDir, c.dip, fmt());
    st.textContent = m.ok ? 'Diam, siap direkam' : 'Bergerak, tahan HP diam';
    pad.classList.toggle('still', !!m.ok);
  };
  const start = async () => { started = true; st.textContent = 'Membaca sensor...'; const w = await startSensor(live, { awake: true }); if (w) msg.textContent = w; };
  const showLast = () => { $('ukur-last').innerHTML = ukurLast.slice(0, 3).map((x) => `<div><b>${esc(x.no)}</b> ${orientText(x.dipDir, x.dip)}<button class="btn small" data-act="ukurUndo" data-id="${x.id}">Batal</button></div>`).join(''); };
  pad.addEventListener('click', () => {
    if (!started) return start();
    const r = takeReading();
    if (!r) { msg.textContent = 'Tahan HP diam, lalu tap lagi.'; try { navigator.vibrate?.([30, 50, 30]); } catch { /* none */ } return; }
    const j = Object.assign(addJoint(s), { ...r, src: 'sensor' });
    touched(); beep();
    msg.textContent = `${j.no} tersimpan`;
    ukurLast.unshift({ id: j.id, no: j.no, ...r }); showLast();
  });
  showLast();
  if (typeof window.DeviceOrientationEvent?.requestPermission !== 'function') start();
}
const applyCalShown = (m) => { const c = applyCal(m, loadCal()); return { dipDir: Math.round(c.dipDir) % 360, dip: Math.round(c.dip) }; };

// ---------- analysis ----------
const SECTIONS = [['temuan', 'A', 'Temuan'], ['analisis', 'B', 'Analisis'], ['potensi', 'C', 'Potensi'], ['rekomendasi', 'D', 'Rekomendasi']];
const ITALIC_RE = new RegExp(`\\b(${ITALIC_TERMS.join('|')})\\b`, 'gi');
const ital = (t) => esc(t).replace(ITALIC_RE, '<i>$1</i>');
const fx = (x, d) => String(Math.round(x * 10 ** d) / 10 ** d);
const conclusionFor = (s, r) => (s.summary?.edited ? s.summary : buildConclusion(r, s));
const BAR_SRC = 'Barton, N., Lien, R., Lunde, J. (1974); NGI (2015) Using the Q-system';

function infoHtml(key) {
  const t = {
    STRENGTH: { source: T.SOURCES[1], rows: T.STRENGTH.map((o) => ({ label: o.label })) },
    Q_JR: { source: `${BAR_SRC}, Tabel Jr`, rows: T.JR.map((o) => ({ label: o.label, rating: o.value })) },
    Q_JA: { source: `${BAR_SRC}, Tabel Ja`, rows: T.JA.map((o) => ({ label: o.label, rating: o.value })) },
  }[key] ?? RT[key];
  return `${t.rows.map((r) => `<div>${esc(r.label ?? r.id)}${r.rating != null ? `<span>${r.rating}</span>` : ''}</div>`).join('')}<small>${esc(t.source)}</small>`;
}

// Calculation breakdown tables (used by Olah data).
function rincianHtml(r) {
  const tbl = (head, rows) => `<div class="tbl"><table class="o-table"><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>${rows.map((rw) => `<tr>${rw.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`;
  const src = (x) => `<small class="src">${esc(x)}</small>`;
  const asm = (x) => (x ? ' <b class="asm">asumsi</b>' : '');
  const det = (title, body) => `<details><summary>${title}</summary>${body}</details>`;
  return (r.rmr.ok ? det(`RMR dasar = ${r.rmr.value}`, tbl(['Parameter', 'Masukan', 'Rating', 'Sumber'],
      r.rmr.rows.map((x) => [esc(x.param), `${esc(String(x.input))}${asm(x.assumed)}${x.note ? `<br><small>${esc(x.note)}</small>` : ''}`, x.rating, src(x.source)]))) : '')
    + (r.smr.items.length ? det('SMR per set dan baji', tbl(['Set', 'Mode', 'A', 'F1', 'F2', 'F3', 'F4', 'SMR', 'Kelas'],
      r.smr.items.map((x) => [esc(x.name), x.mode, fx(x.A, 1), x.F1, x.F2, x.F3, x.F4, fx(x.value, 1), x.cls.label])) + src(RT.SMR_F1.source)) : '')
    + (r.q.ok ? det(`Q = ${fx(r.q.value, 3)}`, tbl(['Parameter', 'Masukan', 'Nilai', 'Sumber'],
      r.q.rows.map((x) => [x.param, `${esc(String(x.input))}${asm(x.assumed)}${x.note ? `<br><small>${esc(x.note)}</small>` : ''}`, fx(x.rating, 3), src(x.source)]))) : '')
    + (r.hb ? det('Hoek-Brown', tbl(['GSI', 'mi', 'D', 'σci', 'mb', 's', 'a'], [[r.hb.gsi, `${r.hb.mi}${asm(r.hb.miAssumed)}`, `${r.hb.D}${asm(r.hb.DAssumed)}`,
      `${r.hb.sigci ?? '-'}${asm(r.hb.sigciAssumed)}`, r.hb.mb.toFixed(4), r.hb.s.toExponential(4), r.hb.a.toFixed(4)]]) + src(RT.HB_D.source)) : '')
    + '<p class="foot"><a href="#/metode">Metode dan referensi lengkap</a></p>';
}

// Helpers handed to the Olah data module.
const olahHelpers = () => ({ session, proposal, esc, fx, ital, orientText, setBar, conclusionFor, rincian: rincianHtml });

function launcherView() {
  setBar('Rock Mass');
  const n = session.stations.length;
  return `<div class="launch">
    <div class="l-head"><h1>Rock Mass</h1><p>${n ? `Sesi berjalan: ${n} stasiun` : 'Belum ada data di perangkat ini'}${notice ? `. ${esc(notice)}` : ''}</p></div>
    <div class="l-tiles three">
      <a class="l-tile" href="#/input"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M10 38 L24 10 L38 38 Z M17 30 H31" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>
        <b>Input data</b><span>Catat stasiun, kekar, dan foto singkapan di lapangan. Bisa offline.</span></a>
      <a class="l-tile" href="#/olah"><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="15" fill="none" stroke="currentColor" stroke-width="3"/><path d="M24 9 V39 M9 24 H39" stroke="currentColor" stroke-width="1.5"/><circle cx="30" cy="18" r="3" fill="currentColor"/><circle cx="17" cy="29" r="3" fill="currentColor"/></svg>
        <b>Olah data</b><span>Set kekar, RMR, SMR, Q, Hoek-Brown, kinematik, dan kesimpulan. Paling nyaman di laptop.</span></a>
      <a class="l-tile" href="#/kalkulator"><svg viewBox="0 0 48 48" aria-hidden="true"><rect x="11" y="7" width="26" height="34" rx="4" fill="none" stroke="currentColor" stroke-width="3"/><path d="M17 15 H31 M17 24 H21 M27 24 H31 M17 32 H21 M27 32 H31" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>
        <b>Kalkulator</b><span>Triaxial ke σci, mi, c, φ; Hoek-Brown ke Mohr-Coulomb dan Erm; point load, Schmidt hammer, satuan.</span></a>
    </div>
    <div class="l-links"><a href="#/set">Pengaturan</a><a href="#/metode">Metode dan referensi</a></div></div>`;
}

function metodeView() {
  setBar('Metode', '#/set', '‹ Pengaturan');
  const f = (t) => `<div class="cell"><span class="lbl">${t}</span></div>`;
  const rumus = group('Rumus', [
    'RMR dasar = UCS + RQD + spasi + kondisi bidang (persistensi, bukaan, kekasaran, isian, pelapukan) + air tanah. Bieniawski (1989).',
    'SMR = RMR dasar + F1 x F2 x F3 + F4. Romana (1985); baji memakai garis potong dua set (Anbalagan dkk. 1992).',
    'Q = (RQD/Jn) x (Jr/Ja) x (Jw/SRF). Barton dkk. (1974); NGI (2015). Pembanding RMR = 9 ln Q + 44 (Bieniawski 1976).',
    'mb = mi exp((GSI - 100)/(28 - 14D)); s = exp((GSI - 100)/(9 - 3D)); a = 1/2 + (e^(-GSI/15) - e^(-20/3))/6. Hoek dkk. (2002).',
    'RQD dari Jv = 110 - 2.5 Jv (Palmström). UCS tanpa nilai: titik tengah kelas ISRM.',
    'Kinematik: bidang (selisih arah ≤ batas lateral, φ < dip < dip lereng); baji (plunge garis potong antara φ dan dip semu lereng); toppling lentur (dip ≥ 90 - dip lereng + φ, Goodman dan Bray 1976); toppling langsung (garis potong menunjam ke dalam lereng, plunge ≥ 90 - dip lereng, Hudson dan Harrison 1997).',
  ].map(f).join(''));
  const tables = [...RT.ALL_TABLES, { title: 'Q: Jr', source: `${BAR_SRC}, Tabel Jr`, rows: T.JR.map((o) => ({ label: o.label, rating: o.value })) },
    { title: 'Q: Ja', source: `${BAR_SRC}, Tabel Ja`, rows: T.JA.map((o) => ({ label: o.label, rating: o.value })) }];
  const tg = tables.map((t) => `<details><summary class="rowbtn">${esc(t.title)}</summary><div class="infobox">${t.rows.map((r) => `<div>${esc(r.label ?? r.desc ?? ('min' in r ? `≥ ${r.min < -1e8 ? '-∞' : r.min}` : r.id ?? `${r.smin}-${r.smax}`))}${r.rating != null ? `<span>${r.rating}</span>` : ''}</div>`).join('')}<small>${esc(t.source)}</small></div></details>`).join('');
  const refs = [...new Set([...tables.map((t) => t.source), ...T.SOURCES])];
  return `${rumus}${group('Tabel bobot', tg)}${group('Referensi', refs.map((x) => `<div class="cell" style="font-size:14px">${esc(x)}</div>`).join(''))}`;
}

async function photoView(s, p) {
  const h = location.hash;
  const sets = s.joints.length ? `<select data-act-change="drawJoint" aria-label="Kekar yang digambar"><option value="">Pilih kekar</option>${
    s.joints.map((j) => `<option value="${j.id}">${esc(j.no)}  ${orientText(j.dipDir, j.dip)}${j.set ? `  ${esc(j.set)}` : ''}</option>`).join('')}</select>` : '';
  view.innerHTML = `<div class="editor">
    <div class="tools">${sets || '<span>Tambah kekar dulu untuk menggambar</span>'}
      <button data-act="pan">Geser</button><button class="red" data-act="delLine">Hapus garis</button>
      <button class="red" data-act="delPhoto">Hapus foto</button><a class="done" href="#/st/${encodeURIComponent(s.id)}">Selesai</a></div>
    <div class="stage" id="stage"></div>
    <div class="info" id="info">Pilih kekar, lalu tarik garis di foto. Zoom dengan dua jari.</div></div>`;
  const blob = await store.getPhoto(p.blobKey);
  if (location.hash !== h) return;
  if (!blob) { $('info').textContent = 'File foto tidak ditemukan di perangkat.'; return; }
  const ed = await mountEditor($('stage'), blob, p, s, {
    onChange: touched,
    onSelect: (lineId) => {
      const l = p.lines.find((x) => x.id === lineId);
      const j = l && s.joints.find((x) => x.id === l.jointId);
      $('info').textContent = j
        ? [j.no, j.set, orientText(j.dipDir, j.dip), lab(T.SPACING, j.spacing) && `spasi ${lab(T.SPACING, j.spacing)}`,
          lab(T.PERSISTENCE, j.persistence) && `persistensi ${lab(T.PERSISTENCE, j.persistence)}`, lab(T.INFILLING, j.infilling)].filter(Boolean).join(', ')
        : 'Tidak ada garis dipilih';
    },
  });
  if (location.hash !== h) { ed.destroy(); return; }
  editor = ed;
}

// ---------- router ----------
let lastHome = '#/';
function route() {
  editor?.destroy(); editor = null; stopSensor();
  view.dataset.hash = location.hash; // input from a view that is already gone must not land on the new one
  const hash = location.hash.replace(/^#/, '') || '/';
  if (hash === '/' || hash === '/input' || hash === '/olah') lastHome = location.hash || '#/';
  document.body.classList.toggle('wide', hash.startsWith('/olah') || hash.startsWith('/kalkulator'));
  const m = hash.match(/^\/st\/([^/]+)(?:\/(j|foto|b)\/([^/]+)|\/(hasil|ukur))?$/);
  let id = null;
  try { id = m && decodeURIComponent(m[1]); } catch { /* bad link, go home */ }
  const s = id && station(id);
  if (hash === '/set') { view.innerHTML = settingsView(); fillStorage(); }
  else if (hash === '/metode') view.innerHTML = metodeView();
  else if (s && m[4] === 'ukur') { view.innerHTML = ukurView(s, { setBar, fmt }); bindUkur(s); }
  else if (s && m[4] === 'hasil') return location.replace(`#/olah/${encodeURIComponent(s.id)}/analisis`);
  else if (hash.startsWith('/olah')) view.innerHTML = olahView(hash, olahHelpers());
  else if (hash.startsWith('/kalkulator')) view.innerHTML = calcView(hash, { setBar, esc });
  else if (hash === '/input') view.innerHTML = home();
  else if (s && m[2] === 'j' && s.joints.find((j) => j.id === m[3])) view.innerHTML = jointView(s, s.joints.find((j) => j.id === m[3]));
  else if (s && m[2] === 'b' && stSections(s)[m[3]]) { view.innerHTML = sectionView(s, m[3]); loadThumbs(); }
  else if (s && m[2] === 'foto' && s.photos.find((p) => p.id === m[3])) return photoView(s, s.photos.find((p) => p.id === m[3]));
  else if (s) view.innerHTML = stationView(s);
  else view.innerHTML = launcherView();
  window.scrollTo(0, 0);
}
const rerender = () => { const y = window.scrollY; route(); window.scrollTo(0, y); };
const thumbUrls = [];
async function loadThumbs() {
  thumbUrls.splice(0).forEach(URL.revokeObjectURL);
  for (const img of view.querySelectorAll('img[data-thumb]')) {
    const b = await store.getPhoto(img.dataset.thumb);
    if (b) { const u = URL.createObjectURL(b); thumbUrls.push(u); img.src = u; }
  }
}
function ctx() {
  const m = location.hash.match(/^#\/(?:st|olah)\/([^/]+)(?:\/(?:j|foto)\/([^/]+))?/);
  let s = null;
  try { s = m && station(decodeURIComponent(m[1])); } catch { /* ignore */ }
  return { s, j: s && s.joints.find((x) => x.id === m[2]), p: s && s.photos.find((x) => x.id === m[2]) };
}
const stHref = (s) => `#/st/${encodeURIComponent(s.id)}`;

// ---------- actions ----------
const actions = {
  go: (el) => { location.hash = el.dataset.href; },
  newStation: () => {
    const last = session.stations.at(-1);
    const s = addStation(session, { pit: last?.pit ?? null });
    if (last) s.blok = last.blok;
    touched(); location.hash = stHref(s);
  },
  pick: (el) => {
    const { s, j } = ctx();
    const o = el.dataset.obj === 'j' ? j : s;
    const f = el.dataset.field;
    o[f] = o[f] === el.dataset.val ? null : el.dataset.val;
    if (f === 'litho') autoLiteratureUcs(s);
    touched(); rerender();
  },
  gsi: (el) => {
    const { s } = ctx();
    const same = s.gsiStructure === el.dataset.r && s.gsiSurface === el.dataset.c;
    s.gsiStructure = same ? null : el.dataset.r; s.gsiSurface = same ? null : el.dataset.c;
    touched(); rerender();
  },
  gps: () => {
    const { s } = ctx();
    const say = (t) => { const m = $('gps-msg'); if (m) m.textContent = t; };
    if (!navigator.geolocation) return say('GPS tidak tersedia, isi manual');
    const before = [s.lat, s.lon];
    say('Mencari GPS...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (s.lat !== before[0] || s.lon !== before[1]) return say('GPS didapat, koordinat yang diketik tetap dipakai');
        s.lat = +pos.coords.latitude.toFixed(6); s.lon = +pos.coords.longitude.toFixed(6); s.gpsAcc = pos.coords.accuracy;
        touched(); rerender();
      },
      () => say('GPS tidak tersedia, isi manual'),
      { enableHighAccuracy: true, timeout: 60000, maximumAge: 30000 }); // cold start without signal is slow
  },
  newJoint: () => { const { s } = ctx(); const j = addJoint(s); touched(); location.hash = `${stHref(s)}/j/${j.id}`; },
  copyJoint: (el, e) => { e.stopPropagation(); const { s } = ctx(); const j = addJoint(s, el.dataset.id); touched(); location.hash = `${stHref(s)}/j/${j.id}`; },
  delJoint: () => { const { s, j } = ctx(); if (!confirm(`Hapus kekar ${j.no}? Garisnya di foto ikut terhapus.`)) return; removeJoint(s, j.id); touched(); location.hash = stHref(s); },
  delStation: async () => {
    const { s } = ctx(); if (!confirm(`Hapus ${s.id} beserta kekar dan fotonya?`)) return;
    const keys = s.photos.flatMap((p) => [p.blobKey, p.thumbKey]).filter(Boolean);
    removeStation(session, s.id); touched(); await saveNow();
    for (const k of keys) await store.deletePhoto(k);
    location.hash = '#/input';
  },
  pan: (el) => { editor?.setMode('pan'); el.classList.add('on'); view.querySelector('.tools select').value = ''; },
  delLine: () => editor?.deleteSelected(),
  info: (el) => {
    const box = view.querySelector(`.infobox[data-info="${el.dataset.key}"]`);
    if (!box) return;
    if (box.hidden) box.innerHTML = infoHtml(el.dataset.key);
    box.hidden = !box.hidden;
  },
  copyConclusion: async () => {
    const { s } = ctx();
    const c = conclusionFor(s, analyzeStation(s));
    const text = [`${s.id}`, ...[['temuan', 'A', 'Temuan'], ['analisis', 'B', 'Analisis'], ['potensi', 'C', 'Potensi'], ['rekomendasi', 'D', 'Rekomendasi']]
      .flatMap(([k, L, name]) => [`${L}. ${name}`, ...(c[k] || []).map((t, i) => `${L}.${i + 1} ${t}`)])].join('\n');
    const msg = $('copy-msg');
    try { await navigator.clipboard.writeText(text); msg.textContent = 'Teks tersalin. Tempel di PPT atau laporan.'; }
    catch { msg.textContent = 'Tidak bisa menyalin otomatis. Pilih teks di pratinjau lalu salin manual.'; }
  },
  ukurUndo: (el) => {
    const { s } = ctx(); removeJoint(s, el.dataset.id); touched();
    ukurLast = ukurLast.filter((x) => x.id !== el.dataset.id);
    el.parentElement.remove(); $('ukur-msg').textContent = 'Bacaan dibatalkan';
  },
  calStart: async () => {
    const w = await startSensor((m) => {
      if (m.error) { $('cal-msg').textContent = m.error; return; }
      if (m.dipDir == null || !$('cal-live')) return;
      $('cal-live').textContent = `${formatOrientation(Math.round(m.dipDir) % 360, Math.round(m.dip), fmt())}${m.ok ? '' : ' (bergerak)'}`;
    });
    if (w) $('cal-msg').textContent = w;
  },
  calSave: () => {
    const r = parseOrientation(fmt(), $('cal-a').value.trim(), $('cal-b').value.trim());
    if (!r.ok) { $('cal-msg').textContent = r.error; return; }
    const cal = calibrate({ dipDir: r.dipDir, dip: r.dip });
    if (!cal) { $('cal-msg').textContent = 'Baca sensor dulu dan tahan HP diam sampai angka berhenti bergerak.'; return; }
    toast('Koreksi kompas disimpan'); rerender();
  },
  calClear: () => { saveCal(null); toast('Koreksi dihapus'); rerender(); },
  calcAddRow: () => { calcAddRow(); rerender(); },
  calcCopy: async () => {
    const out = $('calc-out'), msg = $('calc-msg');
    const text = [$('title').textContent, ...[...out.querySelectorAll('.c-res > div')].map((d) => [...d.children].map((c) => c.textContent).join(' ').trim())].join('\n');
    try { await navigator.clipboard.writeText(text); msg.textContent = 'Hasil tersalin.'; } catch { msg.textContent = 'Tidak bisa menyalin otomatis.'; }
  },
  regen: () => { const { s } = ctx(); s.summary = null; touched(); rerender(); },
  cluster: () => { const { s } = ctx(); proposal = { stationId: s.id, result: clusterSets(s.joints) }; rerender(); },
  cancelSets: () => { proposal = null; rerender(); },
  applySets: () => {
    const { s } = ctx();
    const r = proposal?.result; if (!r) return;
    const ids = new Set([...r.random, ...r.sets.flatMap((x) => x.members)]);
    if (s.joints.some((j) => ids.has(j.id) && j.set) && !confirm('Set yang sudah diisi akan diganti dengan hasil pengelompokan. Lanjut?')) return;
    for (const j of s.joints) if (ids.has(j.id)) j.set = r.sets.find((x) => x.members.includes(j.id))?.name ?? '';
    proposal = null; touched(); rerender();
  },
  delPhoto: async () => {
    const { s, p } = ctx(); if (!confirm('Hapus foto ini?')) return;
    s.photos = s.photos.filter((x) => x !== p); touched(); await saveNow();
    for (const k of [p.blobKey, p.thumbKey].filter(Boolean)) await store.deletePhoto(k);
    location.hash = stHref(s);
  },
  export: async () => {
    const msg = $('exp-msg');
    msg.textContent = 'Menyiapkan ZIP...';
    try {
      const zip = await buildZip(session, {
        get: (p) => store.getPhoto(p.blobKey),
        getAnnotated: async (p, s) => {
          const b = p.lines.length && (await store.getPhoto(p.blobKey));
          return b ? renderAnnotated(b, p.lines, s) : null;
        },
        chart: (s) => (s.joints.some((j) => j.dipDir != null) ? svgToPng(stationChartSvg(s)) : null),
        results: new Map(session.stations.map((st) => { const r = analyzeStation(st); return [st.id, { result: r, conclusion: conclusionFor(st, r), stale: !!(st.summary?.edited && st.summary.hash !== r.inputHash) }]; })),
      });
      const name = exportFileName(session);
      const file = new File([zip], name, { type: 'application/zip' });
      const download = () => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(zip); a.download = name; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      };
      if (navigator.canShare?.({ files: [file] }) && confirm('Bagikan ZIP lewat WA atau Drive? Pilih Batal untuk simpan ke Download.')) {
        try { await navigator.share({ files: [file], title: name }); } catch (err) {
          if (err?.name !== 'NotAllowedError') throw err;
          download(); // tap expired while the ZIP was being built
        }
      } else download();
      session.exported = true;
      await saveNow();
      msg.textContent = `Tersimpan sebagai ${name}`;
    } catch (err) {
      msg.textContent = err?.name === 'AbortError' ? 'Batal dibagikan, data tetap aman di perangkat' : `Ekspor gagal: ${err?.message || err}`;
    }
  },
  newSession: async () => {
    const q = session.exported ? 'Hapus semua data sesi ini dari perangkat? Pastikan ZIP sudah terkirim.' : 'Sesi ini belum diekspor. Hapus semua datanya?';
    if (session.stations.length && !confirm(q)) return;
    await store.clearAll(); session = newSession(); notice = ''; await saveNow(); location.hash = '#/'; rerender();
  },
};

async function svgToPng(svg) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image(); img.src = url; await img.decode();
    const c = document.createElement('canvas'); c.width = 1200; c.height = 680;
    c.getContext('2d').drawImage(img, 0, 0, 1200, 680);
    return await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('grafik gagal dibuat'))), 'image/png'));
  } finally { URL.revokeObjectURL(url); }
}

const changes = {
  ucs: (el) => {
    const { s } = ctx();
    const v = el.value === '' ? null : Number(el.value);
    if (el.validity.badInput || (v != null && (v < 0 || v > 400))) { el.value = ''; return toast('UCS harus angka 0 sampai 400 MPa'); }
    // Typing a value is an explicit user value, so it replaces whatever was there.
    if (v == null) { s.ucs = { value: null, source: null }; autoLiteratureUcs(s); } else s.ucs = { value: v, source: view.querySelector('[data-act-change="ucsSrc"]').value };
    touched(); rerender();
  },
  ucsSrc: (el) => { const { s } = ctx(); if (s.ucs.value != null && s.ucs.source !== 'literatur') { s.ucs.source = el.value; touched(); rerender(); } },
  orientFormat: (el) => { session.settings.orientFormat = el.value; touched(); },
  setJoint: (el) => {
    const { s } = ctx();
    const j = s.joints.find((x) => x.id === el.dataset.id);
    if (!j) return;
    j.set = el.value; proposal = null; touched(); rerender();
  },
  summary: (el) => {
    const { s } = ctx();
    const r = analyzeStation(s);
    const c = conclusionFor(s, r);
    s.summary = saveSummaryEdit(s.summary, c, el.dataset.sec, el.value, r.inputHash);
    touched(); rerender();
  },
  openZip: async (el) => {
    const file = el.files?.[0]; el.value = ''; if (!file) return;
    const msg = $('exp-msg');
    const q = session.exported ? 'Ganti sesi di perangkat ini dengan isi ZIP?' : 'Sesi sekarang belum diekspor dan akan diganti isi ZIP. Lanjut?';
    if (session.stations.length && !confirm(q)) return;
    try {
      msg.textContent = 'Membuka ZIP...';
      const { session: s2, photo } = await readZip(file);
      await store.clearAll();
      for (const st of s2.stations) for (const p of st.photos) {
        const b = await photo(st, p);
        p.blobKey = b ? await store.putPhoto(b) : null;
        p.thumbKey = b ? await store.putPhoto(await compressImage(b, 320)) : null;
      }
      s2.settings ??= { orientFormat: 'dipdir' };
      session = s2; session.exported = true; proposal = null;
      notice = `ZIP dibuka, ${session.stations.length} stasiun`;
      await saveNow(); rerender(); // stay on the current page; a station that no longer exists falls back to the menu
    } catch (err) { msg.textContent = `ZIP gagal dibuka: ${err?.message || err}`; }
  },
  drawJoint: (el) => {
    editor?.setJoint(el.value || null); editor?.setMode(el.value ? 'draw' : 'pan');
    view.querySelector('.tools [data-act="pan"]').classList.toggle('on', !el.value);
  },
  photo: async (el) => {
    const { s } = ctx(); const file = el.files?.[0]; if (!file) return;
    const msg = $('photo-msg'); msg.textContent = 'Memproses foto...';
    try {
      const big = await compressImage(file);
      const blobKey = await store.putPhoto(big);
      const thumbKey = await store.putPhoto(await compressImage(big, 320));
      const p = { id: `F${String(s.photos.length + 1).padStart(2, '0')}-${uid().slice(0, 3)}`, blobKey, thumbKey, lines: [] };
      s.photos.push(p); touched(); location.hash = `${stHref(s)}/foto/${p.id}`;
    } catch (err) { msg.textContent = `Foto gagal diproses: ${err?.message || err}`; }
  },
};

function changeOrientation(el) {
  const { s, j } = ctx();
  const kind = el.dataset.kind;
  const o = el.dataset.orient === 'j' ? j : s;
  const [ia, ib] = view.querySelectorAll(`[data-kind="${kind}"]`);
  const msg = $(`msg-${kind}`);
  const keys = kind === 'slope' ? ['slopeDipDir', 'slopeDip'] : ['dipDir', 'dip'];
  const a = ia.value.trim(), b = ib.value.trim();
  msg.className = 'msg';
  if (!a && !b) { if (o === j) j.src = null; o[keys[0]] = o[keys[1]] = null; msg.textContent = ''; touched(); return; }
  if (!a || !b) { msg.textContent = 'Isi azimuth dan dip'; return; }
  const r = parseOrientation(fmt(), a, b);
  if (!r.ok) { msg.textContent = r.error; return; }
  if (o === j) j.src = null; // a typed value is no longer the sensor reading
  o[keys[0]] = r.dipDir; o[keys[1]] = r.dip;
  msg.className = 'msg ok';
  msg.textContent = fmt() === 'strike' ? `Dip direction ${formatOrientation(r.dipDir, r.dip, 'dipdir')}` : '';
  touched();
}

const stale = () => view.dataset.hash !== location.hash;
view.addEventListener('click', (e) => {
  if (stale()) return;
  const el = e.target.closest('[data-act]');
  if (el && actions[el.dataset.act]) { e.preventDefault(); actions[el.dataset.act](el, e); }
});
view.addEventListener('change', (e) => {
  if (stale()) return;
  const el = e.target;
  if (el.dataset.actChange) return changes[el.dataset.actChange](el);
  if (el.dataset.orient) return changeOrientation(el);
  if (!el.dataset.field) return;
  const { s, j } = ctx();
  const f = el.dataset.field;
  if (el.dataset.obj === 'an') {
    const v = el.value === '' ? null : Number(el.value);
    const { min, max } = el.dataset;
    if (el.validity.badInput || (v != null && (v < +min || v > +max))) { el.value = s.analysis?.[f] ?? ''; return toast(`Isi angka ${min} sampai ${max}`); }
    s.analysis ??= {};
    if (v == null) delete s.analysis[f]; else s.analysis[f] = v;
    touched(); rerender(); return;
  }
  const o = el.dataset.obj === 'j' ? j : s;
  if (f === 'id') {
    const id = el.value.trim(), msg = $('id-msg');
    if (/[/%#<>"'?\\]/.test(id)) { el.value = s.id; msg.textContent = 'ID tidak boleh berisi / % # < > " \' ? \\'; return; }
    if (!id || session.stations.some((x) => x !== s && x.id === id)) { el.value = s.id; msg.textContent = id ? 'ID sudah dipakai' : ''; return; }
    s.id = id; touched(); location.hash = `${stHref(s)}/b/lokasi`; return;
  }
  if (el.type === 'number') {
    const v = el.value === '' ? null : Number(el.value);
    const { min, max } = el.dataset;
    if (el.validity.badInput || (v != null && (v < +min || v > +max))) {
      el.value = o[f] ?? '';
      return toast(`Isi angka ${min} sampai ${max}`);
    }
    o[f] = v;
  } else o[f] = el.value;
  touched();
});
view.addEventListener('input', (e) => { if (e.target.dataset.calc && !stale()) calcInput(e.target, esc); });
window.addEventListener('hashchange', route);

// ---------- start ----------
(async () => {
  await store.requestPersist();
  session = await store.loadSession();
  if (session) notice = `Data sesi sebelumnya dimuat, ${session.stations.length} stasiun`;
  else { session = newSession(); await saveNow(); }
  session.settings ??= { orientFormat: 'dipdir' };
  showStatus(); route();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
