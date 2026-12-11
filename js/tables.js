// Option lists for field input. Class boundaries follow the cited sources; edit here to adjust.

export const SOURCES = [
  'Bieniawski, Z.T. (1989). Engineering Rock Mass Classifications. Wiley. — kelas spasi, persistensi, bukaan, kekasaran, infilling, pelapukan, air tanah (RMR89).',
  'ISRM (1981). Suggested Methods for the Quantitative Description of Discontinuities / Rock Characterization. — kelas kekuatan R0–R6, pelapukan W1–W6.',
  'Romana, M. (1985). New adjustment ratings for application of Bieniawski classification to slopes. — faktor F4 metode penggalian (SMR).',
  'Barton, N., Lien, R., Lunde, J. (1974); NGI (2015). Handbook: Using the Q-system. — Jr, Ja.',
  'Hoek, E., Marinos, P. (2000). GSI chart; Marinos, P., Hoek, E. (2001). Estimating the geotechnical properties of heterogeneous rock masses such as flysch. — GSI.',
  'Suharni, Oktaviani, R., Devy, S.D. (2023). Studi pengaruh densitas batu pasir terhadap nilai kuat tekan pada Formasi Pulau Balang, Kalimantan Timur. Jurnal Teknologi Mineral FT UNMUL 11(2):36–41. — UCS batupasir.',
  'Studi kekuatan batulempung dengan uji Schmidt Hammer dan UCS, Formasi Balikpapan dan Pulaubalang, Samarinda. e-journal.upr.ac.id/index.php/JTP/article/view/10536. — UCS batulempung.',
];

export const STRENGTH = [
  { id: 'R0', label: 'R0 Sangat sangat lemah — tergores kuku', min: 0.25, max: 1 },
  { id: 'R1', label: 'R1 Sangat lemah — hancur dipukul ujung palu, terkupas pisau', min: 1, max: 5 },
  { id: 'R2', label: 'R2 Lemah — terkupas pisau dengan susah, lekuk dangkal oleh palu', min: 5, max: 25 },
  { id: 'R3', label: 'R3 Sedang — tidak terkupas pisau, pecah satu pukulan palu', min: 25, max: 50 },
  { id: 'R4', label: 'R4 Kuat — pecah lebih dari satu pukulan', min: 50, max: 100 },
  { id: 'R5', label: 'R5 Sangat kuat — pecah dengan banyak pukulan', min: 100, max: 250 },
  { id: 'R6', label: 'R6 Ekstrem kuat — hanya terkelupas', min: 250, max: null },
];

export const WEATHERING = [
  { id: 'W1', label: 'W1 Segar' },
  { id: 'W2', label: 'W2 Lapuk ringan' },
  { id: 'W3', label: 'W3 Lapuk sedang' },
  { id: 'W4', label: 'W4 Lapuk tinggi' },
  { id: 'W5', label: 'W5 Lapuk sempurna' },
  { id: 'W6', label: 'W6 Tanah residu' },
];

export const SPACING = [
  { id: 'S1', label: '> 2 m' },
  { id: 'S2', label: '0.6–2 m' },
  { id: 'S3', label: '0.2–0.6 m' },
  { id: 'S4', label: '0.06–0.2 m' },
  { id: 'S5', label: '< 0.06 m' },
];

export const PERSISTENCE = [
  { id: 'P1', label: '< 1 m' },
  { id: 'P2', label: '1–3 m' },
  { id: 'P3', label: '3–10 m' },
  { id: 'P4', label: '10–20 m' },
  { id: 'P5', label: '> 20 m' },
];

export const APERTURE = [
  { id: 'A1', label: 'Tertutup' },
  { id: 'A2', label: '< 0.1 mm' },
  { id: 'A3', label: '0.1–1 mm' },
  { id: 'A4', label: '1–5 mm' },
  { id: 'A5', label: '> 5 mm' },
];

export const ROUGHNESS = [
  { id: 'K1', label: 'Sangat kasar' },
  { id: 'K2', label: 'Kasar' },
  { id: 'K3', label: 'Agak kasar' },
  { id: 'K4', label: 'Halus' },
  { id: 'K5', label: 'Slickensided' },
];

export const INFILLING = [
  { id: 'I1', label: 'Tidak ada' },
  { id: 'I2', label: 'Keras < 5 mm' },
  { id: 'I3', label: 'Keras > 5 mm' },
  { id: 'I4', label: 'Lunak < 5 mm' },
  { id: 'I5', label: 'Lunak > 5 mm' },
];

export const WATER = [
  { id: 'kering', label: 'Kering' },
  { id: 'lembab', label: 'Lembab' },
  { id: 'basah', label: 'Basah' },
  { id: 'menetes', label: 'Menetes' },
  { id: 'mengalir', label: 'Mengalir' },
];

// f4 = Romana (1985) adjustment; mechanical excavation is grouped with normal blasting.
export const EXCAVATION = [
  { id: 'alami', label: 'Lereng alami', f4: 15 },
  { id: 'presplit', label: 'Presplitting', f4: 10 },
  { id: 'smooth', label: 'Smooth blasting', f4: 8 },
  { id: 'normal', label: 'Peledakan normal', f4: 0 },
  { id: 'mekanis', label: 'Gali mekanis', f4: 0 },
  { id: 'kurang', label: 'Peledakan kurang baik', f4: -8 },
];

export const SLOPE_TYPE = [
  { id: 'highwall', label: 'Highwall' },
  { id: 'lowwall', label: 'Lowwall' },
  { id: 'sidewall', label: 'Sidewall' },
  { id: 'disposal', label: 'Disposal' },
  { id: 'lain', label: 'Lainnya' },
];

export const PLANE_TYPE = [
  { id: 'kekar', label: 'Kekar' },
  { id: 'bedding', label: 'Bedding' },
  { id: 'sesar', label: 'Sesar' },
  { id: 'lain', label: 'Lainnya' },
];

export const LITHO = [
  { id: 'batupasir', label: 'Batupasir' },
  { id: 'batulanau', label: 'Batulanau' },
  { id: 'batulempung', label: 'Batulempung / mudstone' },
  { id: 'serpih', label: 'Serpih' },
  { id: 'karbonan', label: 'Batulempung karbonan' },
  { id: 'batubara', label: 'Batubara' },
  { id: 'selang', label: 'Perselingan' },
  { id: 'lain', label: 'Lainnya' },
];

// Only lithologies with a cited local source; values are placeholders ("asumsi") until lab data.
export const LITHO_UCS = [
  { litho: 'batupasir', ucsMPa: 5.4, source: 'Suharni dkk. 2023 — rata-rata 3 lokasi Fm. Pulau Balang (2.98–6.78 MPa)' },
  { litho: 'batulempung', ucsMPa: 0.9, source: 'JTP UPR — batulempung Fm. Balikpapan (0.77–1.03 MPa)' },
];

export const JR = [
  { id: 'A', label: 'A Kekar tak menerus', value: 4 },
  { id: 'B', label: 'B Kasar/tak teratur, bergelombang', value: 3 },
  { id: 'C', label: 'C Halus, bergelombang', value: 2 },
  { id: 'D', label: 'D Slickensided, bergelombang', value: 1.5 },
  { id: 'E', label: 'E Kasar, planar', value: 1.5 },
  { id: 'F', label: 'F Halus, planar', value: 1 },
  { id: 'G', label: 'G Slickensided, planar', value: 0.5 },
  { id: 'H', label: 'H Zona berisi lempung (tanpa kontak dinding)', value: 1 },
];

export const JA = [
  { id: 'A', label: 'A Terisi rapat, keras', value: 0.75 },
  { id: 'B', label: 'B Dinding segar, hanya noda', value: 1 },
  { id: 'C', label: 'C Dinding sedikit teralterasi', value: 2 },
  { id: 'D', label: 'D Lapisan lanau/pasir-lempung', value: 3 },
  { id: 'E', label: 'E Lapisan lempung lunak/licin', value: 4 },
  { id: 'F', label: 'F Butir pasir, bebas lempung', value: 4 },
  { id: 'G', label: 'G Isian lempung terkonsolidasi kuat < 5 mm', value: 6 },
  { id: 'H', label: 'H Isian lempung lunak < 5 mm', value: 8 },
  { id: 'J', label: 'J Isian lempung mengembang', value: 10 },
];

export const GSI_STRUCTURE = [
  { id: 'intact', label: 'Utuh / masif' },
  { id: 'blocky', label: 'Blocky' },
  { id: 'vblocky', label: 'Very blocky' },
  { id: 'disturbed', label: 'Blocky / disturbed / seamy' },
  { id: 'disintegrated', label: 'Disintegrated' },
  { id: 'laminated', label: 'Laminated / sheared' },
];

export const GSI_SURFACE = [
  { id: 'vgood', label: 'Sangat baik' },
  { id: 'good', label: 'Baik' },
  { id: 'fair', label: 'Sedang' },
  { id: 'poor', label: 'Buruk' },
  { id: 'vpoor', label: 'Sangat buruk' },
];

export const GSI_HETERO = [
  { id: 'A', label: 'A Batupasir tebal, very blocky' },
  { id: 'B', label: 'B Batupasir dengan sisipan tipis batulanau' },
  { id: 'C', label: 'C Batupasir dan batulanau seimbang' },
  { id: 'D', label: 'D Batulanau/serpih lanauan dengan lapisan batupasir' },
  { id: 'E', label: 'E Batulanau lemah/serpih lempungan dengan lapisan batupasir' },
  { id: 'F', label: 'F Serpih/batulanau terdeformasi dengan batupasir terpatah' },
  { id: 'G', label: 'G Serpih lanauan/lempungan tak terganggu' },
  { id: 'H', label: 'H Serpih terdeformasi kuat, struktur kacau' },
];
