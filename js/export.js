// Builds the export ZIP. Needs globals XLSX (SheetJS) and JSZip, loaded from vendor/.
import * as T from './tables.js';
import { formatOrientation } from './orientation.js';

export const APP_VERSION = '1.0.0';

const lab = (list, id) => (id == null ? '' : list.find((o) => o.id === id)?.label ?? id);
const v = (x) => (x == null ? '' : x);

function orient(dipDir, dip, fmt) {
  return dipDir == null || dip == null ? '' : formatOrientation(dipDir, dip, fmt);
}

export function buildRows(session) {
  const fmt = session.settings?.orientFormat || 'dipdir';
  const Stasiun = [], Kekar = [], Foto = [];
  for (const s of session.stations) {
    Stasiun.push({
      stasiun_id: s.id, pit: v(s.pit), blok: s.blok, waktu: s.time,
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
        stasiun_id: s.id, set: j.set, jenis: lab(T.PLANE_TYPE, j.planeType),
        dip_dir: v(j.dipDir), dip: v(j.dip), orientasi_input: orient(j.dipDir, j.dip, fmt),
        spasi: lab(T.SPACING, j.spacing), persistensi: lab(T.PERSISTENCE, j.persistence), bukaan: lab(T.APERTURE, j.aperture),
        kekasaran: lab(T.ROUGHNESS, j.roughness), jrc: v(j.jrc), infilling: lab(T.INFILLING, j.infilling), infilling_jenis: j.infillType,
        pelapukan: lab(T.WEATHERING, j.weathering), air: lab(T.WATER, j.water),
        jr: T.JR.find((o) => o.id === j.jr)?.value ?? '', ja: T.JA.find((o) => o.id === j.ja)?.value ?? '', catatan: j.note,
      });
    }
    for (const p of s.photos) {
      Foto.push({
        stasiun_id: s.id, foto_id: p.id, file: `foto/${s.id}_${p.id}.jpg`, file_garis: `foto/${s.id}_${p.id}_garis.jpg`,
        jumlah_garis: p.lines.length,
        set_bergaris: [...new Set(p.lines.map((l) => s.joints.find((j) => j.id === l.jointId)?.set).filter(Boolean))].join(', '),
      });
    }
  }
  const Info = [
    { kunci: 'format_orientasi', nilai: fmt === 'strike' ? 'strike/dip (right-hand rule)' : 'dip direction/dip' },
    { kunci: 'versi_aplikasi', nilai: APP_VERSION },
    { kunci: 'diekspor', nilai: new Date().toISOString() },
    ...T.SOURCES.map((s, i) => ({ kunci: `sumber_${i + 1}`, nilai: s })),
  ];
  return { Stasiun, Kekar, Foto, Info };
}

const safe = (s) => String(s).replace(/[^A-Za-z0-9_.-]+/g, '-').replace(/^-+|-+$/g, '') || 'NA';

export function exportFileName(session) {
  const d = new Date(session.createdAt);
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const pits = [...new Set(session.stations.map((s) => s.pit).filter(Boolean))];
  return `RockMass_${date}_${safe(pits.length ? pits.join('-') : 'NA')}.zip`;
}

// photoStore: { get(photo) -> Blob, getAnnotated(photo, station) -> Blob }
export async function buildZip(session, photoStore, type = 'blob') {
  const rows = buildRows(session);
  const wb = XLSX.utils.book_new();
  const zip = new JSZip();
  for (const [name, data] of Object.entries(rows)) {
    const ws = XLSX.utils.json_to_sheet(data.length ? data : [{}]);
    XLSX.utils.book_append_sheet(wb, ws, name);
    zip.file(`csv/${name}.csv`, '﻿' + XLSX.utils.sheet_to_csv(ws));
  }
  zip.file('data.xlsx', XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
  zip.file('sesi.json', JSON.stringify(session, null, 1));
  for (const s of session.stations) {
    for (const p of s.photos) {
      const orig = await photoStore.get(p);
      if (orig) zip.file(`foto/${s.id}_${p.id}.jpg`, await orig.arrayBuffer());
      const ann = await photoStore.getAnnotated(p, s);
      if (ann) zip.file(`foto/${s.id}_${p.id}_garis.jpg`, await ann.arrayBuffer());
    }
  }
  return zip.generateAsync({ type });
}
