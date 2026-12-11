// Every rating table used in the analysis, once. Calculations and the Excel workbook both read from here.
// Range table: value v gets the row with the largest min <= v. Id table: row looked up by class id.

const NEG = -1e9;
const EPS = 1e-6; // makes "greater than" boundaries usable as "min <=" thresholds

const B89 = 'Bieniawski, Z.T. (1989). Engineering Rock Mass Classifications. Wiley. Tabel RMR (Table 4.1)';
const ROM = 'Romana, M. (1985). New adjustment ratings for application of Bieniawski classification to slopes; Romana dkk. (2003, 2015)';

export const RMR_UCS = { key: 'RMR_UCS', title: 'RMR: kuat tekan batuan utuh (MPa)', source: `${B89}, parameter A1`, rows: [
  { min: NEG, rating: 0 }, { min: 1, rating: 1 }, { min: 5, rating: 2 }, { min: 25, rating: 4 },
  { min: 50, rating: 7 }, { min: 100, rating: 12 }, { min: 250, rating: 15 }] };

export const RMR_RQD = { key: 'RMR_RQD', title: 'RMR: RQD (%)', source: `${B89}, parameter A2`, rows: [
  { min: NEG, rating: 3 }, { min: 25, rating: 8 }, { min: 50, rating: 13 }, { min: 75, rating: 17 }, { min: 90, rating: 20 }] };

export const RMR_SPACING = { key: 'RMR_SPACING', title: 'RMR: spasi bidang', source: `${B89}, parameter A3`, rows: [
  { id: 'S1', label: '> 2 m', rating: 20 }, { id: 'S2', label: '0.6-2 m', rating: 15 }, { id: 'S3', label: '0.2-0.6 m', rating: 10 },
  { id: 'S4', label: '0.06-0.2 m', rating: 8 }, { id: 'S5', label: '< 0.06 m', rating: 5 }] };

export const RMR_PERSISTENCE = { key: 'RMR_PERSISTENCE', title: 'RMR: persistensi', source: `${B89}, pedoman kondisi bidang (E)`, rows: [
  { id: 'P1', label: '< 1 m', rating: 6 }, { id: 'P2', label: '1-3 m', rating: 4 }, { id: 'P3', label: '3-10 m', rating: 2 },
  { id: 'P4', label: '10-20 m', rating: 1 }, { id: 'P5', label: '> 20 m', rating: 0 }] };

export const RMR_APERTURE = { key: 'RMR_APERTURE', title: 'RMR: bukaan', source: `${B89}, pedoman kondisi bidang (E)`, rows: [
  { id: 'A1', label: 'Tertutup', rating: 6 }, { id: 'A2', label: '< 0.1 mm', rating: 5 }, { id: 'A3', label: '0.1-1 mm', rating: 4 },
  { id: 'A4', label: '1-5 mm', rating: 1 }, { id: 'A5', label: '> 5 mm', rating: 0 }] };

export const RMR_ROUGHNESS = { key: 'RMR_ROUGHNESS', title: 'RMR: kekasaran', source: `${B89}, pedoman kondisi bidang (E)`, rows: [
  { id: 'K1', label: 'Sangat kasar', rating: 6 }, { id: 'K2', label: 'Kasar', rating: 5 }, { id: 'K3', label: 'Agak kasar', rating: 3 },
  { id: 'K4', label: 'Halus', rating: 1 }, { id: 'K5', label: 'Slickensided', rating: 0 }] };

export const RMR_INFILLING = { key: 'RMR_INFILLING', title: 'RMR: isian', source: `${B89}, pedoman kondisi bidang (E)`, rows: [
  { id: 'I1', label: 'Tidak ada', rating: 6 }, { id: 'I2', label: 'Keras < 5 mm', rating: 4 }, { id: 'I3', label: 'Keras > 5 mm', rating: 2 },
  { id: 'I4', label: 'Lunak < 5 mm', rating: 2 }, { id: 'I5', label: 'Lunak > 5 mm', rating: 0 }] };

export const RMR_WEATHERING = { key: 'RMR_WEATHERING', title: 'RMR: pelapukan dinding bidang', source: `${B89}, pedoman kondisi bidang (E)`, rows: [
  { id: 'W1', label: 'Segar', rating: 6 }, { id: 'W2', label: 'Lapuk ringan', rating: 5 }, { id: 'W3', label: 'Lapuk sedang', rating: 3 },
  { id: 'W4', label: 'Lapuk tinggi', rating: 1 }, { id: 'W5', label: 'Lapuk sempurna', rating: 0 }] };

export const RMR_WATER = { key: 'RMR_WATER', title: 'RMR: kondisi air tanah', source: `${B89}, parameter A5`, rows: [
  { id: 'kering', label: 'Kering', rating: 15 }, { id: 'lembab', label: 'Lembab', rating: 10 }, { id: 'basah', label: 'Basah', rating: 7 },
  { id: 'menetes', label: 'Menetes', rating: 4 }, { id: 'mengalir', label: 'Mengalir', rating: 0 }] };

export const RMR_CLASS = { key: 'RMR_CLASS', title: 'Kelas RMR', source: `${B89}, Tabel kelas massa batuan (B)`, rows: [
  { min: NEG, rating: 5, label: 'V', desc: 'Sangat buruk' }, { min: 21, rating: 4, label: 'IV', desc: 'Buruk' },
  { min: 41, rating: 3, label: 'III', desc: 'Sedang' }, { min: 61, rating: 2, label: 'II', desc: 'Baik' },
  { min: 81, rating: 1, label: 'I', desc: 'Sangat baik' }] };

// Boundaries: A < 5 -> 1.00, 5 <= A < 10 -> 0.85, 10 <= A < 20 -> 0.70, 20 <= A <= 30 -> 0.40, A > 30 -> 0.15 (Romana ">30").
export const SMR_F1 = { key: 'SMR_F1', title: 'SMR F1 (A = selisih arah, derajat)', source: `${ROM}, Tabel faktor penyesuaian`, rows: [
  { min: NEG, rating: 1 }, { min: 5, rating: 0.85 }, { min: 10, rating: 0.7 }, { min: 20, rating: 0.4 }, { min: 30 + EPS, rating: 0.15 }] };

export const SMR_F2 = { key: 'SMR_F2', title: 'SMR F2 (B = dip bidang atau plunge garis potong)', source: `${ROM}, Tabel faktor penyesuaian; toppling F2 = 1`, rows: [
  { min: NEG, rating: 0.15 }, { min: 20, rating: 0.4 }, { min: 30, rating: 0.7 }, { min: 35, rating: 0.85 }, { min: 45 + EPS, rating: 1 }] };

// C = bj - bs: C < -10 -> -60; -10 <= C < 0 -> -50; C = 0 -> -25; 0 < C <= 10 -> -6; C > 10 -> 0.
export const SMR_F3_PLANAR = { key: 'SMR_F3_PLANAR', title: 'SMR F3 bidang dan baji (C = dip bidang - dip lereng)', source: `${ROM}, Tabel faktor penyesuaian (nilai Bieniawski)`, rows: [
  { min: NEG, rating: -60 }, { min: -10, rating: -50 }, { min: 0, rating: -25 }, { min: EPS, rating: -6 }, { min: 10 + EPS, rating: 0 }] };

// C = bj + bs: C < 110 -> 0; 110 <= C <= 120 -> -6; C > 120 -> -25.
export const SMR_F3_TOPPLE = { key: 'SMR_F3_TOPPLE', title: 'SMR F3 toppling (C = dip bidang + dip lereng)', source: `${ROM}, Tabel faktor penyesuaian`, rows: [
  { min: NEG, rating: 0 }, { min: 110, rating: -6 }, { min: 120 + EPS, rating: -25 }] };

export const SMR_F4 = { key: 'SMR_F4', title: 'SMR F4 metode penggalian', source: `${ROM}, Tabel F4`, rows: [
  { id: 'alami', label: 'Lereng alami', rating: 15 }, { id: 'presplit', label: 'Presplitting', rating: 10 },
  { id: 'smooth', label: 'Smooth blasting', rating: 8 }, { id: 'normal', label: 'Peledakan normal', rating: 0 },
  { id: 'mekanis', label: 'Gali mekanis', rating: 0 }, { id: 'kurang', label: 'Peledakan kurang baik', rating: -8 }] };

export const SMR_CLASS = { key: 'SMR_CLASS', title: 'Kelas SMR', source: `${ROM}, Tabel kelas stabilitas`, rows: [
  { min: NEG, rating: 5, label: 'V', desc: 'Sangat buruk', stability: 'Tidak stabil sepenuhnya', failure: 'Longsoran bidang besar atau seperti tanah', support: 'Gali ulang' },
  { min: 21, rating: 4, label: 'IV', desc: 'Buruk', stability: 'Tidak stabil', failure: 'Longsoran bidang atau baji besar', support: 'Penting atau korektif' },
  { min: 41, rating: 3, label: 'III', desc: 'Sedang', stability: 'Stabil sebagian', failure: 'Beberapa bidang atau banyak baji', support: 'Sistematis' },
  { min: 61, rating: 2, label: 'II', desc: 'Baik', stability: 'Stabil', failure: 'Beberapa blok', support: 'Sesekali' },
  { min: 81, rating: 1, label: 'I', desc: 'Sangat baik', stability: 'Stabil sepenuhnya', failure: 'Tidak ada', support: 'Tidak perlu' }] };

export const ROMANA_SUPPORT = { key: 'ROMANA_SUPPORT', title: 'Kelompok tindakan menurut SMR', source: `${ROM}. Rentang 65-100, 30-75, 20-60 terkonfirmasi; rentang perlindungan, drainase, gali ulang perlu dicek ke naskah asli`, rows: [
  { id: 'none', smin: 65, smax: 100, rating: 0, label: 'Tanpa perlakuan atau scaling' },
  { id: 'protect', smin: 45, smax: 70, rating: 0, label: 'Perlindungan: parit kaki, pagar, jaring' },
  { id: 'reinforce', smin: 30, smax: 75, rating: 0, label: 'Perkuatan: baut batuan, angkur' },
  { id: 'concrete', smin: 20, smax: 60, rating: 0, label: 'Beton: shotcrete, beton gigi, balok, dinding kaki' },
  { id: 'drain', smin: 10, smax: 40, rating: 0, label: 'Drainase permukaan dan dalam' },
  { id: 'reexc', smin: 10, smax: 30, rating: 0, label: 'Gali ulang atau perubahan geometri lereng' }] };

const BAR = 'Barton, N., Lien, R., Lunde, J. (1974); NGI (2015) Using the Q-system';
export const Q_JW = { key: 'Q_JW', title: 'Q: Jw dari kondisi air (pemetaan, asumsi)', source: `${BAR}, Tabel Jw; pemetaan dari isian lapangan adalah asumsi`, rows: [
  { id: 'kering', label: 'Kering', rating: 1 }, { id: 'lembab', label: 'Lembab', rating: 1 }, { id: 'basah', label: 'Basah', rating: 0.66 },
  { id: 'menetes', label: 'Menetes', rating: 0.5 }, { id: 'mengalir', label: 'Mengalir', rating: 0.33 }] };

export const Q_CLASS = { key: 'Q_CLASS', title: 'Kelas Q', source: `${BAR}, kelas kualitas massa batuan`, rows: [
  { min: NEG, rating: 9, label: 'Luar biasa buruk' }, { min: 0.01, rating: 8, label: 'Ekstrem buruk' },
  { min: 0.1, rating: 7, label: 'Sangat buruk' }, { min: 1, rating: 6, label: 'Buruk' }, { min: 4, rating: 5, label: 'Sedang' },
  { min: 10, rating: 4, label: 'Baik' }, { min: 40, rating: 3, label: 'Sangat baik' }, { min: 100, rating: 2, label: 'Ekstrem baik' },
  { min: 400, rating: 1, label: 'Luar biasa baik' }] };

const HOEK = 'Hoek, E., Carranza-Torres, C., Corkum, B. (2002). Hoek-Brown failure criterion, 2002 edition; Hoek (2007) Practical Rock Engineering';
export const HB_D = { key: 'HB_D', title: 'Hoek-Brown D dari metode penggalian (asumsi)', source: `${HOEK}, pedoman faktor D untuk lereng`, rows: [
  { id: 'alami', label: 'Lereng alami', rating: 0 }, { id: 'presplit', label: 'Presplitting', rating: 0.7 },
  { id: 'smooth', label: 'Smooth blasting', rating: 0.7 }, { id: 'mekanis', label: 'Gali mekanis', rating: 0.7 },
  { id: 'normal', label: 'Peledakan produksi', rating: 1 }, { id: 'kurang', label: 'Peledakan kurang baik', rating: 1 }] };

export const HB_MI = { key: 'HB_MI', title: 'Hoek-Brown mi per litologi', source: 'Hoek (2007) Practical Rock Engineering, tabel nilai mi (17±4 batupasir, 7±2 batulanau, 4±2 batulempung, 6±2 serpih; batubara 8-21 tidak diisi)', rows: [
  { id: 'batupasir', label: 'Batupasir', rating: 17 }, { id: 'batulanau', label: 'Batulanau', rating: 7 },
  { id: 'batulempung', label: 'Batulempung', rating: 4 }, { id: 'serpih', label: 'Serpih', rating: 6 },
  { id: 'karbonan', label: 'Batulempung karbonan (asumsi = batulempung)', rating: 4 }] };

export const STRENGTH_MID = { key: 'STRENGTH_MID', title: 'Titik tengah kelas kekuatan (MPa, asumsi)', source: 'ISRM (1981) kelas kekuatan R0-R6; titik tengah rentang, R6 diambil batas bawah 250', rows: [
  { id: 'R0', label: 'R0', rating: 0.625 }, { id: 'R1', label: 'R1', rating: 3 }, { id: 'R2', label: 'R2', rating: 15 },
  { id: 'R3', label: 'R3', rating: 37.5 }, { id: 'R4', label: 'R4', rating: 75 }, { id: 'R5', label: 'R5', rating: 175 },
  { id: 'R6', label: 'R6', rating: 250 }] };

export const ALL_TABLES = [RMR_UCS, RMR_RQD, RMR_SPACING, RMR_PERSISTENCE, RMR_APERTURE, RMR_ROUGHNESS, RMR_INFILLING,
  RMR_WEATHERING, RMR_WATER, RMR_CLASS, SMR_F1, SMR_F2, SMR_F3_PLANAR, SMR_F3_TOPPLE, SMR_F4, SMR_CLASS, ROMANA_SUPPORT,
  Q_JW, Q_CLASS, HB_D, HB_MI, STRENGTH_MID];

export function rate(table, value) {
  let row = table.rows[0];
  for (const r of table.rows) if (value >= r.min) row = r;
  return { rating: row.rating, row };
}

export function rateId(table, id) {
  const row = table.rows.find((r) => r.id === id);
  return row ? { rating: row.rating, row } : null;
}
