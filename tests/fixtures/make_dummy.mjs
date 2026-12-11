// Builds a practice session ZIP (dummy data) that the app opens with "Buka ZIP".
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const APP = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const require = createRequire(APP + '/package.json');
const PHOTOS = process.argv[2] || '/tmp/dummy';
const OUT = process.argv[3] || new URL('./Latihan_RockMass_dummy.zip', import.meta.url).pathname;
globalThis.XLSX = require(APP + '/vendor/xlsx.full.min.js');
globalThis.JSZip = require(APP + '/vendor/jszip.min.js');
const { newSession, addStation, addJoint, autoLiteratureUcs } = await import(APP + '/js/model.js');
const { buildZip } = await import(APP + '/js/export.js');

let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const jit = (v, s) => v + (rnd() * 2 - 1) * s;

const s = newSession();
s.createdAt = '2026-12-10T08:00:00+08:00';
s.exported = true;

function station(base, sets) {
  const st = addStation(s, { pit: base.pit });
  Object.assign(st, base);
  if (base.litho === 'batulempung') autoLiteratureUcs(st);
  for (const set of sets) {
    for (let i = 0; i < set.n; i++) {
      const j = addJoint(st);
      Object.assign(j, set.cond, {
        dipDir: Math.round((jit(set.dd, set.spread ?? 7) + 360) % 360),
        dip: Math.round(Math.min(90, Math.max(1, jit(set.dip, (set.spread ?? 7) * 0.7)))),
        planeType: set.type || 'kekar',
      });
    }
  }
  return st;
}
const C = (spacing, persistence, aperture, roughness, infilling, weathering, water, jr, ja, infillType = '') =>
  ({ spacing, persistence, aperture, roughness, infilling, weathering, water, jr, ja, infillType });

const st1 = station({
  pit: 'Utara', blok: 'B2', time: '2026-12-10T08:40:00+08:00', lat: 0.981245, lon: 117.952310, gpsAcc: 6,
  slopeDipDir: 250, slopeDip: 55, slopeHeight: 20, slopeType: 'highwall', excavation: 'mekanis',
  litho: 'batupasir', lithoNote: 'Batupasir sedang, berlapis, sisipan karbonan tipis', weathering: 'W2', strength: 'R2',
  ucs: { value: 12, source: 'estimasi' }, schmidt: 28, rqd: 70, jv: 7, water: 'lembab',
  gsiStructure: 'blocky', gsiSurface: 'good', gsi: 55, gsiHetero: 'B',
  note: 'Bidang searah lereng terlihat jelas di tengah face. Rembesan kecil di kaki lereng.',
}, [
  { dd: 248, dip: 40, n: 5, cond: C('S3', 'P3', 'A3', 'K3', 'I4', 'W2', 'lembab', 'C', 'D', 'lempung') },
  { dd: 140, dip: 80, n: 5, cond: C('S3', 'P2', 'A2', 'K2', 'I1', 'W2', 'kering', 'B', 'B') },
  { dd: 20, dip: 70, n: 4, cond: C('S2', 'P2', 'A2', 'K2', 'I1', 'W2', 'kering', 'B', 'B') },
  { dd: 250, dip: 8, n: 2, spread: 3, type: 'bedding', cond: C('S2', 'P5', 'A1', 'K4', 'I1', 'W2', 'lembab', 'F', 'B') },
  { dd: 320, dip: 35, n: 1, spread: 1, cond: C('S4', 'P1', 'A2', 'K3', 'I1', 'W2', 'kering', 'E', 'B') },
  { dd: 95, dip: 25, n: 1, spread: 1, cond: C('S4', 'P1', 'A2', 'K3', 'I1', 'W2', 'kering', 'E', 'B') },
]);
const st2 = station({
  pit: 'Utara', blok: 'B3', time: '2026-12-10T10:15:00+08:00', lat: 0.983902, lon: 117.955874, gpsAcc: 9,
  slopeDipDir: 160, slopeDip: 45, slopeHeight: 15, slopeType: 'sidewall', excavation: 'mekanis',
  litho: 'batulempung', lithoNote: 'Batulempung abu-abu gelap, mudah slaking', weathering: 'W3', strength: 'R1',
  rqd: 35, jv: 18, water: 'basah',
  gsiStructure: 'disturbed', gsiSurface: 'poor', gsi: 30, gsiHetero: 'E',
  note: 'Permukaan lereng basah setelah hujan semalam. Ada retakan tarik di crest sekitar 2 m dari tepi.',
}, [
  { dd: 160, dip: 38, n: 4, cond: C('S4', 'P3', 'A4', 'K4', 'I5', 'W3', 'basah', 'F', 'H', 'lempung lunak') },
  { dd: 70, dip: 75, n: 4, cond: C('S4', 'P2', 'A3', 'K3', 'I4', 'W3', 'lembab', 'C', 'D', 'lanau') },
  { dd: 340, dip: 76, n: 3, cond: C('S3', 'P2', 'A3', 'K3', 'I4', 'W3', 'lembab', 'C', 'D', 'lanau') },
]);
const st3 = station({
  pit: 'Selatan', blok: 'C1', time: '2026-12-10T13:05:00+08:00', lat: 0.962118, lon: 117.948760, gpsAcc: 5,
  slopeDipDir: 70, slopeDip: 60, slopeHeight: 25, slopeType: 'highwall', excavation: 'presplit',
  litho: 'selang', lithoNote: 'Perselingan batupasir dan batulanau', weathering: 'W2', strength: 'R3',
  ucs: { value: 32, source: 'lab' }, pli: 1.4, schmidt: 36, rqd: 80, jv: 5, water: 'kering',
  gsiStructure: 'blocky', gsiSurface: 'good', gsi: 60, gsiHetero: 'C',
  note: 'Dua set kekar membentuk baji di bagian atas face, perpotongan menunjam ke arah lereng.',
}, [
  { dd: 30, dip: 55, n: 4, cond: C('S3', 'P3', 'A2', 'K2', 'I1', 'W2', 'kering', 'B', 'B') },
  { dd: 115, dip: 58, n: 4, cond: C('S3', 'P3', 'A2', 'K2', 'I2', 'W2', 'kering', 'B', 'C', 'kalsit') },
  { dd: 250, dip: 85, n: 3, cond: C('S2', 'P2', 'A1', 'K2', 'I1', 'W1', 'kering', 'A', 'A') },
]);
const st4 = station({
  pit: 'Selatan', blok: 'C2', time: '2026-12-10T14:30:00+08:00', lat: 0.960347, lon: 117.951602, gpsAcc: 7,
  slopeDipDir: 255, slopeDip: 28, slopeHeight: 10, slopeType: 'lowwall', excavation: 'alami',
  litho: 'batubara', lithoNote: 'Seam batubara, cleat rapat', weathering: 'W1', strength: 'R2',
  ucs: { value: 8, source: 'estimasi' }, rqd: 55, jv: 12, water: 'lembab',
  gsiStructure: 'vblocky', gsiSurface: 'fair', gsi: 45,
  note: 'Lowwall mengikuti bidang perlapisan. Lapisan lempung tipis di floor seam.',
}, [
  { dd: 330, dip: 85, n: 5, spread: 5, cond: C('S5', 'P1', 'A2', 'K4', 'I1', 'W1', 'lembab', 'F', 'B') },
  { dd: 60, dip: 86, n: 4, spread: 5, cond: C('S5', 'P1', 'A2', 'K4', 'I1', 'W1', 'lembab', 'F', 'B') },
  { dd: 255, dip: 20, n: 2, spread: 2, type: 'bedding', cond: C('S2', 'P5', 'A3', 'K4', 'I4', 'W2', 'lembab', 'F', 'E', 'lempung') },
]);

// One photo per station with a few lines tied to measured joints.
const lines = [[[.15, .25], [.55, .62]], [[.62, .15], [.48, .85]], [[.3, .7], [.85, .52]]];
for (const st of [st1, st2, st3, st4]) {
  st.photos.push({
    id: `F01-${st.id.slice(-2)}`, blobKey: 'k', thumbKey: null,
    lines: lines.map((pts, i) => ({ id: `L${i + 1}`, jointId: st.joints[i * 4]?.id ?? st.joints[0].id, points: pts.map(([x, y]) => ({ x, y })) })),
  });
}
const owner = (p) => s.stations.find((st) => st.photos.includes(p));
const bytes = await buildZip(s, { get: async (p) => new Blob([readFileSync(`${PHOTOS}/${owner(p).id}.jpg`)]), getAnnotated: async () => null }, 'uint8array');
writeFileSync(OUT, bytes);
console.log(s.stations.map((x) => `${x.id} ${x.pit} ${x.joints.length} kekar`).join('\n'));
