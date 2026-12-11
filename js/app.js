import * as T from './tables.js';
import { newSession, addStation, addJoint, autoLiteratureUcs, removeStation, removeJoint, uid } from './model.js';
import { parseOrientation, formatOrientation } from './orientation.js';
import { buildZip, exportFileName } from './export.js';
import { compressImage, renderAnnotated, mountEditor, setColor } from './photo.js';
import * as store from './store.js';

const view = document.getElementById('view');
const statusEl = document.getElementById('status');
let session, editor = null, banner = '';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = () => session.settings.orientFormat;
const azLabel = () => (fmt() === 'strike' ? 'Strike' : 'Dip dir');
const lab = (list, id) => list.find((o) => o.id === id)?.label ?? '';
const station = (id) => session.stations.find((s) => s.id === id);

// ---------- persistence ----------
let saveTimer;
function touched() {
  session.exported = false;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 300);
  showStatus();
}
function saveNow() {
  clearTimeout(saveTimer);
  return store.saveSession(session).then(showStatus, () => {
    statusEl.textContent = 'GAGAL MENYIMPAN — segera ekspor';
    statusEl.className = 'status warn';
  });
}
// Android may kill a backgrounded tab: commit the focused field and save at once.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden || !session) return;
  document.activeElement?.blur?.();
  saveNow();
});
function showStatus() {
  statusEl.textContent = session.exported ? 'Sudah diekspor' : 'Belum diekspor';
  statusEl.className = 'status' + (session.exported ? '' : ' warn');
}

// ---------- small render helpers ----------
const chips = (obj, field, list, cur) =>
  `<div class="chips">${list.map((o) => `<button class="chip${o.id === cur ? ' on' : ''}" data-act="pick" data-obj="${obj}" data-field="${field}" data-val="${esc(o.id)}">${esc(o.label)}</button>`).join('')}</div>`;
const field = (label, html, cls = '') => `<label class="f ${cls}"><span>${label}</span>${html}</label>`;
const num = (obj, f, v, step = 'any') => `<input type="number" inputmode="decimal" step="${step}" data-obj="${obj}" data-field="${f}" value="${v ?? ''}">`;
const txt = (obj, f, v) => `<input type="text" data-obj="${obj}" data-field="${f}" value="${esc(v)}">`;
function orientInputs(obj, kind, dipDir, dip) {
  const [a, b] = dipDir == null ? ['', ''] : formatOrientation(dipDir, dip, fmt()).split('/');
  return `<div class="row">
    ${field(azLabel(), `<input class="num" inputmode="decimal" data-orient="${obj}" data-kind="${kind}" data-part="a" value="${a}">`)}
    ${field('Dip', `<input class="num" inputmode="decimal" data-orient="${obj}" data-kind="${kind}" data-part="b" value="${b}">`)}
    <span class="err" id="err-${obj}-${kind}"></span></div>`;
}
const orientText = (d, p) => (d == null ? '—' : formatOrientation(d, p, fmt()));

// ---------- screens ----------
function home() {
  const rows = session.stations.map((s) => `<tr class="link" data-act="go" data-href="#/st/${s.id}">
    <td class="n">${s.id}</td><td>${esc(s.pit || '—')}</td><td>${esc(s.blok || '—')}</td>
    <td>${esc(lab(T.LITHO, s.litho) || '—')}</td><td class="n">${orientText(s.slopeDipDir, s.slopeDip)}</td>
    <td class="n">${s.joints.length}</td><td class="n">${s.photos.length}</td></tr>`).join('');
  const d = new Date(session.createdAt);
  return `${banner ? `<div class="banner">${esc(banner)}</div>` : ''}
  <h1>Sesi ${d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}</h1>
  <p class="meta">${session.stations.length} stasiun · orientasi ${fmt() === 'strike' ? 'strike/dip (RHR)' : 'dip direction/dip'}</p>
  <div class="scroll"><table class="data"><thead><tr><th>Stasiun</th><th>Pit</th><th>Blok</th><th>Litologi</th><th>Lereng</th><th>Kekar</th><th>Foto</th></tr></thead>
  <tbody>${rows || '<tr><td colspan="7" class="meta">Belum ada stasiun.</td></tr>'}</tbody></table></div>
  <div class="actions">
    <button class="primary" data-act="newStation">+ Stasiun</button>
    <button data-act="export" ${session.stations.length ? '' : 'disabled'}>Ekspor ZIP</button>
    <a class="btn" href="#/set">Pengaturan</a>
    <button class="danger" data-act="newSession">Sesi baru</button>
  </div>
  <p class="err" id="exp-msg"></p>`;
}

function gsiGrid(s) {
  const head = T.GSI_SURFACE.map((c) => `<th>${c.label}</th>`).join('');
  const body = T.GSI_STRUCTURE.map((r) => `<tr><th>${r.label}</th>${T.GSI_SURFACE.map((c) => {
    const on = s.gsiStructure === r.id && s.gsiSurface === c.id;
    return `<td><button class="${on ? 'on' : ''}" data-act="gsi" data-r="${r.id}" data-c="${c.id}" aria-label="${r.label} / ${c.label}">${on ? '●' : ''}</button></td>`;
  }).join('')}</tr>`).join('');
  return `<div class="scroll"><table class="gsi"><tr><th></th>${head}</tr>${body}</table></div>`;
}

function stationView(s) {
  const lit = T.LITHO_UCS.find((l) => l.litho === s.litho);
  const ucsNote = s.ucs.value == null ? 'Belum ada nilai' :
    `${s.ucs.value} MPa · ${s.ucs.source}${s.ucs.source === 'literatur' && lit ? ` (asumsi: ${esc(lit.source)})` : ''}`;
  const joints = s.joints.map((j) => `<tr class="link" data-act="go" data-href="#/st/${s.id}/j/${j.id}">
    <td><span class="swatch" style="background:${setColor(j.set)}"></span>${esc(j.set)}</td>
    <td class="n">${orientText(j.dipDir, j.dip)}</td><td>${lab(T.SPACING, j.spacing)}</td><td>${lab(T.PERSISTENCE, j.persistence)}</td>
    <td>${lab(T.APERTURE, j.aperture)}</td><td>${lab(T.INFILLING, j.infilling)}</td>
    <td><button class="chip" data-act="copyJoint" data-id="${j.id}">Salin</button></td></tr>`).join('');
  const thumbs = s.photos.map((p) => `<a href="#/st/${s.id}/foto/${p.id}"><img data-thumb="${p.blobKey}" alt="Foto ${p.id}"><span>${p.id} · ${p.lines.length} garis</span></a>`).join('');
  return `<p class="meta"><a href="#/">Sesi</a> › ${s.id}</p>
  <h1>${esc(s.id)}</h1>
  <h2>A. Lokasi</h2><div class="sheet">
    <div class="row">${field('ID stasiun', txt('st', 'id', s.id))}${field('Blok', txt('st', 'blok', s.blok))}<span class="err" id="id-msg"></span></div>
    <div class="row">${field('Pit', chips('st', 'pit', [{ id: 'Utara', label: 'Utara' }, { id: 'Selatan', label: 'Selatan' }], s.pit))}</div>
    <div class="row">${field('Lat', num('st', 'lat', s.lat))}${field('Lon', num('st', 'lon', s.lon))}
      <button data-act="gps">Ambil GPS</button><span class="meta" id="gps-msg">${s.gpsAcc != null ? `GPS ±${Math.round(s.gpsAcc)} m` : ''}</span></div>
  </div>
  <h2>B. Lereng</h2><div class="sheet">
    ${orientInputs('st', 'slope', s.slopeDipDir, s.slopeDip)}
    <div class="row">${field('Tinggi (m)', num('st', 'slopeHeight', s.slopeHeight))}</div>
    <div class="row">${field('Jenis', chips('st', 'slopeType', T.SLOPE_TYPE, s.slopeType))}</div>
    <div class="row">${field('Metode penggalian', chips('st', 'excavation', T.EXCAVATION, s.excavation))}</div>
  </div>
  <h2>C. Material</h2><div class="sheet">
    <div class="row">${field('Litologi', chips('st', 'litho', T.LITHO, s.litho))}</div>
    <div class="row">${field('Keterangan litologi', txt('st', 'lithoNote', s.lithoNote), 'wide')}</div>
    <div class="row">${field('Pelapukan', chips('st', 'weathering', T.WEATHERING, s.weathering))}</div>
    <div class="row">${field('Kekuatan (uji palu/pisau)', chips('st', 'strength', T.STRENGTH.map((o) => ({ id: o.id, label: `${o.id} ${o.max ? `${o.min}–${o.max}` : `>${o.min}`} MPa` })), s.strength))}</div>
    <p class="note">${esc(lab(T.STRENGTH, s.strength))}</p>
    <div class="row">${field('UCS (MPa)', `<input type="number" inputmode="decimal" step="any" data-act-change="ucs" value="${s.ucs.source === 'literatur' ? '' : s.ucs.value ?? ''}">`)}
      ${field('Sumber', `<select data-act-change="ucsSrc"><option value="estimasi" ${s.ucs.source === 'estimasi' ? 'selected' : ''}>Estimasi</option><option value="lab" ${s.ucs.source === 'lab' ? 'selected' : ''}>Lab / data bor</option></select>`)}
      ${field('PLI Is50 (MPa)', num('st', 'pli', s.pli))}${field('Schmidt (R)', num('st', 'schmidt', s.schmidt))}</div>
    <p class="note">UCS terpakai: ${ucsNote}</p>
    <div class="row">${field('RQD (%)', num('st', 'rqd', s.rqd))}${field('Jv (kekar/m³)', num('st', 'jv', s.jv))}</div>
    <div class="row">${field('Air tanah', chips('st', 'water', T.WATER, s.water))}</div>
  </div>
  <h2>D. GSI</h2><div class="sheet">
    ${gsiGrid(s)}
    <div class="row">${field('Nilai GSI', num('st', 'gsi', s.gsi, 1))}</div>
    <div class="row">${field('Batuan heterogen (Marinos & Hoek)', chips('st', 'gsiHetero', T.GSI_HETERO, s.gsiHetero))}</div>
  </div>
  <h2>E. Kekar / bidang diskontinuitas</h2>
  <div class="scroll"><table class="data"><thead><tr><th>Set</th><th>${azLabel()}/Dip</th><th>Spasi</th><th>Persist.</th><th>Bukaan</th><th>Infilling</th><th></th></tr></thead>
  <tbody>${joints || '<tr><td colspan="7" class="meta">Belum ada kekar.</td></tr>'}</tbody></table></div>
  <div class="actions"><button class="primary" data-act="newJoint">+ Kekar</button></div>
  <h2>F. Foto singkapan</h2>
  <div class="thumbs">${thumbs}</div>
  <div class="actions">
    <label class="btn primary">Ambil foto<input type="file" accept="image/*" capture="environment" data-act-change="photo" hidden></label>
    <label class="btn">Dari galeri<input type="file" accept="image/*" data-act-change="photo" hidden></label>
    <span class="meta" id="photo-msg"></span>
  </div>
  <h2>G. Catatan</h2>
  <textarea data-obj="st" data-field="note">${esc(s.note)}</textarea>
  <div class="actions"><a class="btn" href="#/">Kembali</a><button class="danger" data-act="delStation">Hapus stasiun</button></div>`;
}

function jointView(s, j) {
  const opt = (list) => list.map((o) => ({ id: o.id, label: o.label }));
  return `<p class="meta"><a href="#/">Sesi</a> › <a href="#/st/${s.id}">${s.id}</a> › ${esc(j.set)}</p>
  <h1><span class="swatch" style="background:${setColor(j.set)}"></span>${esc(j.set)}</h1>
  <div class="sheet">
    <div class="row">${field('Set', txt('j', 'set', j.set))}</div>
    <div class="row">${field('Jenis bidang', chips('j', 'planeType', T.PLANE_TYPE, j.planeType))}</div>
    ${orientInputs('j', 'joint', j.dipDir, j.dip)}
    <div class="row">${field('Spasi', chips('j', 'spacing', T.SPACING, j.spacing))}</div>
    <div class="row">${field('Persistensi', chips('j', 'persistence', T.PERSISTENCE, j.persistence))}</div>
    <div class="row">${field('Bukaan', chips('j', 'aperture', T.APERTURE, j.aperture))}</div>
    <div class="row">${field('Kekasaran', chips('j', 'roughness', T.ROUGHNESS, j.roughness))}${field('JRC', num('j', 'jrc', j.jrc, 1))}</div>
    <div class="row">${field('Infilling', chips('j', 'infilling', T.INFILLING, j.infilling))}${field('Jenis isian', txt('j', 'infillType', j.infillType))}</div>
    <div class="row">${field('Pelapukan dinding', chips('j', 'weathering', T.WEATHERING.slice(0, 5), j.weathering))}</div>
    <div class="row">${field('Air', chips('j', 'water', T.WATER, j.water))}</div>
    <div class="row">${field('Jr (Q)', chips('j', 'jr', opt(T.JR), j.jr))}</div>
    <div class="row">${field('Ja (Q)', chips('j', 'ja', opt(T.JA), j.ja))}</div>
    <div class="row">${field('Catatan', txt('j', 'note', j.note), 'wide')}</div>
  </div>
  <div class="actions">
    <a class="btn primary" href="#/st/${s.id}">Selesai</a>
    <button data-act="copyJoint" data-id="${j.id}">Salin ke kekar baru</button>
    <button class="danger" data-act="delJoint">Hapus kekar</button>
  </div>`;
}

function settingsView() {
  return `<p class="meta"><a href="#/">Sesi</a> › Pengaturan</p><h1>Pengaturan</h1>
  <div class="sheet"><div class="row">${field('Format orientasi', `<select data-act-change="orientFormat">
    <option value="dipdir" ${fmt() === 'dipdir' ? 'selected' : ''}>Dip direction / dip (245/62)</option>
    <option value="strike" ${fmt() === 'strike' ? 'selected' : ''}>Strike / dip, right-hand rule (155/62)</option></select>`)}</div>
  <p class="note">Data tersimpan sebagai dip direction/dip. Mengganti format hanya mengubah tampilan dan isian.</p></div>
  <h2>Sumber tabel</h2><ol class="note">${T.SOURCES.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
  <p class="note">Versi 1.0.0</p>`;
}

async function photoView(s, p) {
  const opts = s.joints.map((j) => `<button class="chip set" data-act="drawJoint" data-id="${j.id}" style="border-color:${setColor(j.set)}">${esc(j.set)}</button>`).join('');
  view.innerHTML = `<div class="editor">
    <div class="tools">${opts || '<span class="meta">Tambah kekar dulu untuk menggambar.</span>'}
      <button class="chip" data-act="pan">Geser / pilih</button>
      <button class="chip danger" data-act="delLine">Hapus garis</button>
      <button class="chip danger" data-act="delPhoto">Hapus foto</button>
      <a class="btn primary" href="#/st/${s.id}">Selesai</a></div>
    <div class="stage" id="stage"></div>
    <div class="info" id="info">Pilih set kekar, lalu tarik garis dengan jari. Dua jari untuk zoom.</div></div>`;
  const blob = await store.getPhoto(p.blobKey);
  editor = await mountEditor(document.getElementById('stage'), blob, p, s, {
    onChange: touched,
    onSelect: (lineId) => {
      const l = p.lines.find((x) => x.id === lineId);
      const j = l && s.joints.find((x) => x.id === l.jointId);
      document.getElementById('info').textContent = j
        ? `${j.set}  ${orientText(j.dipDir, j.dip)}  spasi ${lab(T.SPACING, j.spacing) || '—'}  persist. ${lab(T.PERSISTENCE, j.persistence) || '—'}  ${lab(T.INFILLING, j.infilling) || ''}`
        : 'Tidak ada garis dipilih.';
    },
  });
}

// ---------- router ----------
function route() {
  editor?.destroy(); editor = null;
  const h = location.hash.replace(/^#/, '') || '/';
  const m = h.match(/^\/st\/([^/]+)(?:\/(j|foto)\/([^/]+))?$/);
  if (h === '/set') view.innerHTML = settingsView();
  else if (m && station(decodeURIComponent(m[1]))) {
    const s = station(decodeURIComponent(m[1]));
    if (m[2] === 'j' && s.joints.find((j) => j.id === m[3])) view.innerHTML = jointView(s, s.joints.find((j) => j.id === m[3]));
    else if (m[2] === 'foto' && s.photos.find((p) => p.id === m[3])) return photoView(s, s.photos.find((p) => p.id === m[3]));
    else { view.innerHTML = stationView(s); loadThumbs(); }
  } else view.innerHTML = home();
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
  const m = location.hash.match(/^#\/st\/([^/]+)(?:\/(?:j|foto)\/([^/]+))?/);
  const s = m && station(decodeURIComponent(m[1]));
  return { s, j: s && s.joints.find((x) => x.id === m[2]), p: s && s.photos.find((x) => x.id === m[2]) };
}

// ---------- actions ----------
const actions = {
  go: (el) => { location.hash = el.dataset.href; },
  newStation: () => {
    const last = session.stations.at(-1);
    const s = addStation(session, { pit: last?.pit ?? null });
    if (last) s.blok = last.blok;
    touched(); location.hash = `#/st/${s.id}`;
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
    const msg = document.getElementById('gps-msg');
    if (!navigator.geolocation) { msg.textContent = 'GPS tidak tersedia, isi manual'; return; }
    msg.textContent = 'Mencari GPS…';
    navigator.geolocation.getCurrentPosition(
      (pos) => { s.lat = +pos.coords.latitude.toFixed(6); s.lon = +pos.coords.longitude.toFixed(6); s.gpsAcc = pos.coords.accuracy; touched(); rerender(); },
      () => { msg.textContent = 'GPS tidak tersedia, isi manual'; },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
  },
  newJoint: () => { const { s } = ctx(); const j = addJoint(s); touched(); location.hash = `#/st/${s.id}/j/${j.id}`; },
  copyJoint: (el, e) => { e.stopPropagation(); const { s } = ctx(); const j = addJoint(s, el.dataset.id); touched(); location.hash = `#/st/${s.id}/j/${j.id}`; },
  delJoint: () => { const { s, j } = ctx(); if (!confirm(`Hapus ${j.set}? Garisnya di foto ikut terhapus.`)) return; removeJoint(s, j.id); touched(); location.hash = `#/st/${s.id}`; },
  delStation: async () => {
    const { s } = ctx(); if (!confirm(`Hapus ${s.id} beserta kekar dan fotonya?`)) return;
    const keys = s.photos.map((p) => p.blobKey);
    removeStation(session, s.id); touched(); await saveNow();
    for (const k of keys) await store.deletePhoto(k);
    location.hash = '#/';
  },
  drawJoint: (el) => {
    editor?.setJoint(el.dataset.id); editor?.setMode('draw');
    view.querySelectorAll('.tools .chip').forEach((c) => c.classList.toggle('on', c === el));
  },
  pan: (el) => { editor?.setMode('pan'); view.querySelectorAll('.tools .chip').forEach((c) => c.classList.toggle('on', c === el)); },
  delLine: () => editor?.deleteSelected(),
  delPhoto: async () => {
    const { s, p } = ctx(); if (!confirm('Hapus foto ini?')) return;
    s.photos = s.photos.filter((x) => x !== p); touched(); await saveNow(); await store.deletePhoto(p.blobKey); location.hash = `#/st/${s.id}`;
  },
  export: async () => {
    const msg = document.getElementById('exp-msg');
    msg.textContent = 'Menyiapkan ZIP…';
    try {
      const zip = await buildZip(session, {
        get: (p) => store.getPhoto(p.blobKey),
        getAnnotated: async (p, s) => {
          const b = p.lines.length && (await store.getPhoto(p.blobKey));
          return b ? renderAnnotated(b, p.lines, s) : null;
        },
      });
      const name = exportFileName(session);
      const file = new File([zip], name, { type: 'application/zip' });
      const download = () => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(zip); a.download = name; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      };
      if (navigator.canShare?.({ files: [file] }) && confirm('Bagikan ZIP (WA/Drive)? Batal = simpan ke Download.')) {
        try { await navigator.share({ files: [file], title: name }); } catch (err) {
          if (err?.name !== 'NotAllowedError') throw err;
          download(); // gesture expired while building the ZIP
        }
      } else download();
      session.exported = true;
      await store.saveSession(session); showStatus();
      msg.textContent = `Diekspor: ${name}`;
    } catch (err) {
      msg.textContent = err?.name === 'AbortError' ? 'Batal dibagikan. Data tetap tersimpan.' : `Ekspor gagal: ${err?.message || err}`;
    }
  },
  newSession: async () => {
    const q = session.exported ? 'Hapus semua data sesi ini dari tablet? Pastikan ZIP sudah terkirim.' : 'Belum diekspor. Hapus semua data sesi ini?';
    if (session.stations.length && !confirm(q)) return;
    await store.clearAll(); session = newSession(); banner = ''; await store.saveSession(session); showStatus(); location.hash = '#/'; rerender();
  },
};

const changes = {
  ucs: (el) => {
    const { s } = ctx();
    const src = el.closest('.row').querySelector('[data-act-change="ucsSrc"]').value;
    const v = el.value === '' ? null : Number(el.value);
    // Typing in the field is an explicit user value, so it replaces whatever was there.
    if (v == null) { s.ucs = { value: null, source: null }; autoLiteratureUcs(s); } else s.ucs = { value: v, source: src };
    touched(); rerender();
  },
  ucsSrc: (el) => { const { s } = ctx(); if (s.ucs.value != null && s.ucs.source !== 'literatur') { s.ucs.source = el.value; touched(); } },
  orientFormat: (el) => { session.settings.orientFormat = el.value; touched(); },
  photo: async (el) => {
    const { s } = ctx(); const file = el.files?.[0]; if (!file) return;
    const msg = document.getElementById('photo-msg'); msg.textContent = 'Memproses foto…';
    try {
      const key = await store.putPhoto(await compressImage(file));
      const p = { id: `F${String(s.photos.length + 1).padStart(2, '0')}-${uid().slice(0, 3)}`, blobKey: key, lines: [] };
      s.photos.push(p); touched(); location.hash = `#/st/${s.id}/foto/${p.id}`;
    } catch (err) { msg.textContent = `Foto gagal diproses: ${err?.message || err}`; }
  },
};

view.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (el && actions[el.dataset.act]) { e.preventDefault(); actions[el.dataset.act](el, e); }
});
view.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.actChange) return changes[el.dataset.actChange](el);
  const { s, j } = ctx();
  if (el.dataset.orient) {
    const o = el.dataset.orient === 'j' ? j : s;
    const row = el.closest('.row');
    const a = row.querySelector('[data-part="a"]').value, b = row.querySelector('[data-part="b"]').value;
    const errEl = row.querySelector('.err');
    const keys = el.dataset.kind === 'slope' ? ['slopeDipDir', 'slopeDip'] : ['dipDir', 'dip'];
    if (a === '' && b === '') { o[keys[0]] = o[keys[1]] = null; errEl.textContent = ''; touched(); return; }
    if (a === '' || b === '') return;
    const r = parseOrientation(fmt(), a, b);
    errEl.textContent = r.ok ? (fmt() === 'strike' ? `= dip dir ${formatOrientation(r.dipDir, r.dip, 'dipdir')}` : '') : r.error;
    if (r.ok) { o[keys[0]] = r.dipDir; o[keys[1]] = r.dip; touched(); }
    return;
  }
  if (!el.dataset.field) return;
  const o = el.dataset.obj === 'j' ? j : s;
  if (el.dataset.field === 'id') {
    const id = el.value.trim();
    const msg = document.getElementById('id-msg');
    if (/[\/%#<>"'?\\]/.test(id)) { el.value = s.id; msg.textContent = 'ID tidak boleh berisi / % # < > " \' ? \\'; return; }
    if (!id || session.stations.some((x) => x !== s && x.id === id)) { el.value = s.id; msg.textContent = id ? 'ID sudah dipakai' : ''; return; }
    s.id = id; touched(); location.hash = `#/st/${encodeURIComponent(id)}`; return;
  }
  o[el.dataset.field] = el.type === 'number' ? (el.value === '' ? null : Number(el.value)) : el.value;
  touched();
});
window.addEventListener('hashchange', route);

// ---------- start ----------
(async () => {
  await store.requestPersist();
  session = await store.loadSession();
  if (session) banner = `Sesi dilanjutkan · ${session.stations.length} stasiun`;
  else { session = newSession(); await store.saveSession(session); }
  session.settings ??= { orientFormat: 'dipdir' };
  showStatus(); route();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
