// Builds the export ZIP. Needs globals XLSX (SheetJS) and JSZip, loaded from vendor/.
import * as T from './tables.js';
import { formatOrientation } from './orientation.js';
import { newSession, addStation, addJoint } from './model.js';
import { addAnalysisSheets, conclusionText } from './workbook.js';

export const APP_VERSION = '1.0.0';

const safe = (s) => String(s).replace(/[^A-Za-z0-9_.-]+/g, '-').replace(/^-+|-+$/g, '') || 'NA';
const photoName = (s, p, suffix = '') => `foto/${safe(s.id)}_${safe(p.id)}${suffix}.jpg`;
const lab = (list, id) => (id == null ? '' : list.find((o) => o.id === id)?.label ?? id);
const v = (x) => (x == null ? '' : x);

const p2 = (n) => String(n).padStart(2, '0');
// Local wall-clock time (mine runs on WITA), not UTC.
export function localTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
}

function orient(dipDir, dip, fmt) {
  return dipDir == null || dip == null ? '' : formatOrientation(dipDir, dip, fmt);
}

export function buildRows(session) {
  const fmt = session.settings?.orientFormat || 'dipdir';
  const Stasiun = [], Kekar = [], Foto = [];
  for (const s of session.stations) {
    Stasiun.push({
      stasiun_id: s.id, pit: v(s.pit), blok: s.blok, waktu: localTime(s.time),
      lat: v(s.lat), lon: v(s.lon), gps_akurasi_m: v(s.gpsAcc),
      lereng_dip_dir: v(s.slopeDipDir), lereng_dip: v(s.slopeDip), lereng_input: orient(s.slopeDipDir, s.slopeDip, fmt),
      tinggi_m: v(s.slopeHeight), jenis_lereng: lab(T.SLOPE_TYPE, s.slopeType), metode_gali: lab(T.EXCAVATION, s.excavation),
      litologi: lab(T.LITHO, s.litho), litologi_ket: s.lithoNote, pelapukan: lab(T.WEATHERING, s.weathering),
      kekuatan_kelas: v(s.strength), ucs_mpa: v(s.ucs.value), ucs_sumber: v(s.ucs.source),
      pli_mpa: v(s.pli), schmidt: v(s.schmidt), rqd: v(s.rqd), jv: v(s.jv), air: lab(T.WATER, s.water),
      gsi_struktur: lab(T.GSI_STRUCTURE, s.gsiStructure), gsi_permukaan: lab(T.GSI_SURFACE, s.gsiSurface),
      gsi_heterogen: v(s.gsiHetero), gsi: v(s.gsi),
      jumlah_kekar: s.joints.length, jumlah_foto: s.photos.length, catatan: s.note,
    });
    for (const j of s.joints) {
      Kekar.push({
        stasiun_id: s.id, no: j.no, set: j.set, jenis: lab(T.PLANE_TYPE, j.planeType),
        dip_dir: v(j.dipDir), dip: v(j.dip), orientasi_input: orient(j.dipDir, j.dip, fmt),
        spasi: lab(T.SPACING, j.spacing), persistensi: lab(T.PERSISTENCE, j.persistence), bukaan: lab(T.APERTURE, j.aperture),
        kekasaran: lab(T.ROUGHNESS, j.roughness), jrc: v(j.jrc), infilling: lab(T.INFILLING, j.infilling), infilling_jenis: j.infillType,
        pelapukan: lab(T.WEATHERING, j.weathering), air: lab(T.WATER, j.water),
        jr: T.JR.find((o) => o.id === j.jr)?.value ?? '', ja: T.JA.find((o) => o.id === j.ja)?.value ?? '', catatan: j.note,
        sumber_orientasi: j.src === 'sensor' ? 'sensor HP' : 'manual',
      });
    }
    for (const p of s.photos) {
      Foto.push({
        stasiun_id: s.id, foto_id: p.id, file: photoName(s, p), file_garis: photoName(s, p, '_garis'),
        jumlah_garis: p.lines.length,
        kekar_bergaris: [...new Set(p.lines.map((l) => s.joints.find((j) => j.id === l.jointId)?.no).filter(Boolean))].join(', '),
      });
    }
  }
  const Info = [
    { kunci: 'format_orientasi', nilai: fmt === 'strike' ? 'strike/dip (right-hand rule)' : 'dip direction/dip' },
    { kunci: 'versi_aplikasi', nilai: APP_VERSION },
    { kunci: 'diekspor', nilai: localTime(new Date().toISOString()) },
    ...T.SOURCES.map((s, i) => ({ kunci: `sumber_${i + 1}`, nilai: s })),
  ];
  return { Stasiun, Kekar, Foto, Info };
}


export function exportFileName(session) {
  const d = new Date(session.createdAt);
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const pits = [...new Set(session.stations.map((s) => s.pit).filter(Boolean))];
  return `RockMass_${date}_${safe(pits.length ? pits.join('-') : 'NA')}.zip`;
}

// Column names for empty sheets, taken from the row builder itself so they never drift.
function headers() {
  const s = newSession();
  const st = addStation(s, {});
  addJoint(st);
  st.photos.push({ id: 'x', lines: [] });
  return Object.fromEntries(Object.entries(buildRows(s)).map(([k, v]) => [k, Object.keys(v[0])]));
}

// photoStore: { get(photo) -> Blob, getAnnotated(photo, station) -> Blob, chart?(station) -> Blob, results?: Map<id,{result,conclusion}> }
export async function buildZip(session, photoStore, type = 'blob') {
  const rows = buildRows(session);
  const wb = XLSX.utils.book_new();
  const zip = new JSZip();
  for (const [name, data] of Object.entries(rows)) {
    const ws = data.length ? XLSX.utils.json_to_sheet(data) : XLSX.utils.aoa_to_sheet([headers()[name]]);
    XLSX.utils.book_append_sheet(wb, ws, name);
    zip.file(`csv/${name}.csv`, '﻿' + XLSX.utils.sheet_to_csv(ws));
  }
  if (photoStore.results) {
    addAnalysisSheets(wb, session, photoStore.results);
    zip.file('kesimpulan.txt', '\ufeff' + conclusionText(session, photoStore.results));
  }
  zip.file('data.xlsx', XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
  zip.file('sesi.json', JSON.stringify(session, null, 1));
  for (const s of session.stations) {
    for (const p of s.photos) {
      const orig = await photoStore.get(p);
      if (orig) zip.file(photoName(s, p), await orig.arrayBuffer());
      const ann = await photoStore.getAnnotated(p, s);
      if (ann) zip.file(photoName(s, p, '_garis'), await ann.arrayBuffer());
    }
    const chart = await photoStore.chart?.(s);
    if (chart) zip.file(`grafik/${safe(s.id)}_struktur.png`, await chart.arrayBuffer());
  }
  return zip.generateAsync({ type });
}

// Opens an export ZIP from another device so the session can be edited here.
export async function readZip(data) {
  const zip = await JSZip.loadAsync(data);
  const f = zip.file('sesi.json');
  const session = f && JSON.parse(await f.async('string'));
  if (!Array.isArray(session?.stations)) throw new Error('Bukan file ekspor Rock Mass');
  const photo = async (s, p) => {
    const e = zip.file(photoName(s, p));
    return e ? new Blob([await e.async('uint8array')], { type: 'image/jpeg' }) : null;
  };
  return { session, photo };
}
