# Desain v2: Analisis Massa Batuan, Kesimpulan, dan Ringkasan

Tanggal: 2026-12-11. Lanjutan dari `2026-12-11-rockmass-field-app-design.md` (v1, sudah dipakai pengguna).

## 1. Tujuan dan alasan

v1 sudah memindahkan pencatatan lapangan ke tablet. Waktu yang masih terbuang ada di sore sampai besok pagi: menghitung RMR/SMR secara manual di Excel, menarik kesimpulan, lalu menyusun bahan presentasi. v2 menghitung semuanya dari data v1 dan menghasilkan kesimpulan yang siap dipakai. Kesimpulan itu harus bisa dipertanggungjawabkan secara akademis: setiap angka bisa ditelusuri ke tabel bobot, rumus, dan sumber pustakanya.

## 2. Sasaran

- Hitung per stasiun: RMR89 dasar, SMR (Romana) per set dan pasangan set, Q (Barton), GSI dengan parameter Hoek-Brown, analisis kinematik, dan scanline (kalau ada data).
- Kesimpulan otomatis dengan pola eksum pengguna: **Temuan, Analisis, Potensi, Rekomendasi**. Teksnya bisa diedit, dan rekomendasi awal mengacu pada tabel Romana.
- Halaman **Hasil** di aplikasi, plus **ringkasan 16:9 per stasiun** (PNG dan PDF) dengan format sendiri, untuk dipresentasikan langsung atau ditempel ke PPT.
- **Excel dengan rumus hidup** dan tabel bobot yang bisa diedit, untuk audit dan pembobotan versi pengguna.
- Dapat ditelusuri di aplikasi: rincian rating per parameter dengan sumber, keterangan kelas di setiap isian, dan halaman Metode dan Referensi.
- Kalkulator dan konversi mandiri (triaxial, Mohr-Coulomb dan Hoek-Brown, PLI, Schmidt, Erm, satuan) serta Q-slope (§8.8–8.9).
- Semua jalan offline dan sama di tablet maupun PC.

## 3. Bukan sasaran

- Template PPT perusahaan (pengguna memilih format sendiri).
- Mengedit tabel bobot di dalam aplikasi. Pembobotan alternatif dilakukan di Excel.
- Analisis stabilitas numerik (FK, LEM). Aplikasi hanya menyiapkan parameter Hoek-Brown untuk Slide/GeoStudio.
- Pengelompokan atau analisis gabungan lintas stasiun.

## 4. Anti-sasaran

- Angka di aplikasi berbeda dengan rumus Excel. Selisih sekecil apa pun dianggap gagal.
- Ada nilai yang muncul tanpa bisa ditunjukkan asal rating, tabel, dan sumbernya.
- Default yang diam-diam: setiap nilai yang diasumsikan (SRF, D, sudut gesek, mi, UCS dari kelas, RQD dari Jv) harus ditandai "asumsi" lengkap dengan nilainya.
- Teks kesimpulan yang sudah diedit pengguna tertimpa otomatis saat hitungan berubah.
- Hasil terdengar pasti padahal datanya kurang. Contoh: SMR dihitung padahal set belum ditentukan. Dalam kasus seperti ini yang ditampilkan adalah apa yang kurang, bukan angka.

## 5. Batasan

- Dibangun di atas aplikasi v1: vanilla JS, PWA, offline, IndexedDB, ekspor ZIP. Tampilan mengikuti gaya v1 (grouped list, aksen kobalt, tanpa gaya template AI).
- Data v1 dan file latihan harus tetap bisa dibuka. Stasiun lama tanpa data scanline tetap terhitung.
- Library tambahan hanya kalau memang perlu, dan disertakan di `vendor/`.

## 6. Pendekatan yang ditimbang

| Opsi | Kelebihan | Kekurangan |
|---|---|---|
| **A. Ditambahkan ke aplikasi yang sama**, dengan Excel berumus sebagai bukti (dipilih) | Hasil tersedia di lapangan dan di laptop; offline; satu alat | Rumus tidak terlihat di layar, jadi diganti dengan rincian dan Excel berumus |
| B. Hitungan di workbook Excel bertemplate | Rumus terlihat | Tidak ada hasil di lapangan, grafik terbatas, logika di dua tempat |
| C. Aplikasi analisis Python di PC | Paling leluasa | Tidak jalan di tablet, harus dipasang |

Pengguna memilih **A** dengan syarat pertanggungjawaban rumus tetap ada. Syarat itu dipenuhi oleh bagian §9.

## 7. Keputusan pengguna

- Output: gabungan hasil di aplikasi dan file ekspor. Format presentasi bebas, tidak wajib template perusahaan.
- Ada analisis kinematik (jenis longsoran dan jatuhan) dari set kekar.
- Rekomendasi awal mengacu pada pustaka (Romana).
- Spasi dan kondisi bidang untuk RMR diambil dari **set paling kritis**.
- Ada scanline, Hoek-Brown, dan nilai default yang bisa diubah (usulan Claude, disetujui).

## 8. Hitungan

Semua tabel dan rumus di bawah harus diperiksa ke sumber aslinya saat dibangun. Nomor tabel dan halaman dicatat di `Tabel_Rating` dan di halaman Metode. Kalau ada perbedaan, sumber yang menang dan perbedaannya dicatat.

### 8.1 Set paling kritis

Set paling kritis adalah set dengan SMR terendah (§8.3). Kalau set belum ditentukan, tidak ada RMR yang memakai kondisi set. Aplikasi menampilkan "Kelompokkan set dulu". Bidang `bedding` dan `sesar` ikut dievaluasi sebagai set tersendiri dengan label masing-masing.

### 8.2 RMR89 dasar (Bieniawski 1989), bobot bertingkat

- **UCS**: >250 → 15; 100–250 → 12; 50–100 → 7; 25–50 → 4; 5–25 → 2; 1–5 → 1; <1 → 0. Sumber nilai, berurutan: nilai lab atau estimasi, lalu titik tengah kelas R (ditandai asumsi), lalu literatur (asumsi).
- **RQD**: 90–100 → 20; 75–90 → 17; 50–75 → 13; 25–50 → 8; <25 → 3. Sumber, berurutan: scanline (Priest-Hudson), lalu ukuran langsung, lalu dari Jv (Palmström: RQD = 110 − 2.5·Jv, dibatasi 0–100; asumsi).
- **Spasi** (set kritis, atau spasi sebenarnya dari scanline): >2 m → 20; 0.6–2 → 15; 0.2–0.6 → 10; 0.06–0.2 → 8; <0.06 → 5.
- **Kondisi bidang** (set kritis), jumlah dari:
  - Persistensi: <1 → 6; 1–3 → 4; 3–10 → 2; 10–20 → 1; >20 → 0
  - Bukaan: tertutup → 6; <0.1 → 5; 0.1–1 → 4; 1–5 → 1; >5 → 0
  - Kekasaran: sangat kasar → 6; kasar → 5; agak kasar → 3; halus → 1; slickensided → 0
  - Infilling: tidak ada → 6; keras <5 → 4; keras >5 → 2; lunak <5 → 2; lunak >5 → 0
  - Pelapukan: segar → 6; ringan → 5; sedang → 3; tinggi → 1; lapuk sempurna → 0
- **Air tanah**: kering → 15; lembab → 10; basah → 7; menetes → 4; mengalir → 0.
- **Kelas**: 81–100 I sangat baik; 61–80 II baik; 41–60 III sedang; 21–40 IV buruk; ≤20 V sangat buruk.
- Kalau ada parameter yang kosong, RMR tidak dihitung. Yang ditampilkan adalah daftar isian yang kurang.

### 8.3 SMR (Romana 1985), bobot bertingkat

SMR = RMRb + F1·F2·F3 + F4, dihitung untuk tiap set (rata-rata orientasi set dari pengelompokan v1) dan tiap garis potong pasangan set (baji, Anbalagan dkk. 1992). αj/βj adalah arah dan kemiringan set (untuk baji: trend dan plunge garis potong), αs/βs adalah arah dan kemiringan lereng.

- **Longsoran bidang dan baji**: A = |αj − αs|; F1: >30° → 0.15; 20–30 → 0.40; 10–20 → 0.70; 5–10 → 0.85; <5 → 1.00. F2 dari βj: <20 → 0.15; 20–30 → 0.40; 30–35 → 0.70; 35–45 → 0.85; >45 → 1.00. F3 dari C = βj − βs: >10 → 0; 0 sampai 10 → −6; 0 → −25; −10 sampai 0 → −50; <−10 → −60.
- **Toppling**: A = |αj − αs − 180|; F1 sama seperti di atas; F2 = 1; F3 dari βj + βs: <110 → 0; 110–120 → −6; >120 → −25.
- **F4**: alami +15; presplit +10; smooth blasting +8; peledakan normal atau gali mekanis 0; peledakan kurang baik −8.
- **Kelas** (Romana): I 81–100 sangat baik, stabil sepenuhnya; II 61–80 baik, stabil; III 41–60 sedang, stabil sebagian; IV 21–40 buruk, tidak stabil; V 0–20 sangat buruk, tidak stabil sepenuhnya. Dilengkapi tipe longsoran yang diharapkan sesuai tabel Romana.
- SMR terendah menentukan kelas lereng dan rekomendasi.

### 8.4 Q (Barton dkk. 1974; NGI 2015)

Q = (RQD/Jn)·(Jr/Ja)·(Jw/SRF), dengan RQD minimal 10.

- **Jn** dari jumlah set hasil pengelompokan, plus "acak" kalau ada kekar yang tidak masuk set: 0 set → 1; 1 → 2; 1 + acak → 3; 2 → 4; 2 + acak → 6; 3 → 9; 3 + acak → 12; ≥4 → 15.
- **Jr/Ja** dari set paling kritis, yaitu yang Jr/Ja-nya terkecil.
- **Jw** dari air tanah (pemetaan usulan, ditandai asumsi): kering/lembab → 1.0; basah → 0.66; menetes → 0.5; mengalir → 0.33.
- **SRF** default 2.5 (tegangan rendah dekat permukaan), bisa diubah per stasiun.
- **Kelas**: <0.01 luar biasa buruk; 0.01–0.1 ekstrem buruk; 0.1–1 sangat buruk; 1–4 buruk; 4–10 sedang; 10–40 baik; 40–100 sangat baik; 100–400 ekstrem baik; >400 luar biasa baik.
- **Pembanding**: RMR ≈ 9·ln Q + 44 (Bieniawski 1976), ditampilkan sebagai cek konsistensi.

### 8.5 GSI dan Hoek-Brown (Hoek, Carranza-Torres & Corkum 2002)

- mb = mi·exp((GSI − 100)/(28 − 14D))
- s = exp((GSI − 100)/(9 − 3D))
- a = 1/2 + 1/6·(e^(−GSI/15) − e^(−20/3))
- **mi** per litologi dari tabel Hoek (harus disertai sumber); kalau tidak ada, pengguna mengisi sendiri.
- **D** dari metode penggalian (default, ditandai asumsi): alami 0; presplit atau smooth 0.7; gali mekanis 0.7; peledakan normal 1.0; peledakan kurang baik 1.0.
- **σci** dari UCS terpakai.
- Output: GSI, mi, D, σci, mb, s, a, untuk input Slide/GeoStudio.

### 8.6 Kinematik (Markland; Hoek & Bray 1981; Goodman & Bray 1976; Wyllie & Mah 2004)

Sudut gesek φ default 30°, batas lateral default 20°, keduanya bisa diubah per stasiun.

- **Bidang**: |αj − αs| ≤ batas lateral, dan φ < βj < βs.
- **Baji**: garis potong pasangan set dengan plunge ψi > φ dan ψi < kemiringan semu lereng ke arah trend garis potong, serta trend dalam ±90° dari arah lereng.
- **Toppling lentur**: |αj − αs − 180| ≤ batas lateral, dan βj ≥ (90 − βs) + φ.
- **Toppling langsung**: mengikuti kriteria garis potong dan bidang dasar menurut Hudson & Harrison (1997) / Rocscience Dips. Kriterianya harus dicek ke sumber saat dibangun.
- Hasil per set atau pasangan: "berpotensi" atau "tidak", disertai alasan dalam angka. Di stereonet ditandai zona dan set yang berpotensi.

### 8.7 Scanline (Priest & Hudson 1976, 1981; Terzaghi 1965)

- **Isian per stasiun** (opsional): arah dan plunge pita, panjang L, posisi awal.
- **Isian per kekar**: jarak sepanjang pita (m), plus opsional panjang jejak dan terminasi (0/1/2).
- **Frekuensi** λ = N/L.
- **Spasi semu** per set dari jarak berurutan. **Spasi sebenarnya** = spasi semu × |cos δ|, dengan δ = sudut antara pita dan normal set. Bobot Terzaghi w = 1/|cos δ|, dibatasi 10.
- **RQD** teoritis = 100·e^(−0.1λ)·(0.1λ + 1), dengan ambang 0.1 m.
- Kalau scanline ada, hasilnya menggantikan spasi kelas dan RQD perkiraan di RMR, dan sumbernya ditandai "scanline".

### 8.8 Kalkulator dan konversi (permintaan pengguna, 14:41)

Menu **Kalkulator** berdiri sendiri, tidak butuh data stasiun. Setiap alat menampilkan rumus, sumber, dan asumsinya, ditambah tombol salin hasil.

- **Triaxial → parameter batuan utuh**: masukan pasangan (σ3, σ1), minimal 3 titik, ditambah UCS opsional.
  - Hoek-Brown: regresi linear y = (σ1 − σ3)² terhadap x = σ3 (Hoek & Brown 1980; Hoek 2007), menghasilkan σci = √b dan mi = m/σci, serta R².
  - Mohr-Coulomb: regresi σ1 = k·σ3 + b, dengan φ = asin((k − 1)/(k + 1)) dan c = b·(1 − sinφ)/(2·cosφ).
  - Grafik selubung beserta titik uji.
- **Mohr-Coulomb → UCS**: σc = 2c·cosφ/(1 − sinφ), dan arah sebaliknya kalau salah satu besaran diketahui.
- **Hoek-Brown → Mohr-Coulomb setara** (Hoek, Carranza-Torres & Corkum 2002). Rumus c′ dan φ′ untuk σ3n = σ3max/σci. Untuk lereng, σ3max = 0.72·σcm·(σcm/(γH))^−0.91. Masukannya GSI, mi, D, σci, γ, H.
- **Mohr-Coulomb → Hoek-Brown**: tidak ada rumus tunggal. Dibuat dengan mencocokkan selubung HB (dengan GSI dan D dari pengguna) ke garis MC pada rentang σ3 yang sama dengan cara kuadrat terkecil. Hasilnya diberi label "pendekatan".
- **Kekuatan massa batuan global σcm** (Hoek dkk. 2002) dan **modulus Erm** (Hoek & Diederichs 2006: versi sederhana dari GSI dan D, dan versi dengan Ei kalau Ei diketahui).
- **PLI → UCS**: Is50 = F·Is dengan F = (De/50)^0.45 (ISRM 1985); UCS = K·Is50, K default 24, bisa diubah, dan sumbernya dicantumkan.
- **Schmidt hammer → UCS**: beberapa korelasi terbitan (dicari dan dicantumkan sumbernya saat dibangun, misalnya Katz dkk. 2000 dan Aydin & Basu 2005), dengan tipe palu L/N.
- **RMR, SMR, Q cepat**: formulir langsung tanpa stasiun, memakai modul hitungan yang sama.
- **Satuan**: MPa, kPa, kg/cm², psi; densitas (g/cm³) ke berat isi (kN/m³).

Hasil yang terkait stasiun (c′, φ′ setara, σcm, Erm) ikut dihitung di halaman Hasil dan masuk sheet `HoekBrown` di Excel berumus. Untuk itu ada isian per stasiun: berat isi γ (default per litologi, ditandai asumsi) dan tinggi lereng (sudah ada dari v1).

### 8.9 Q-slope (Bar & Barton 2017), opsional per stasiun

- Q-slope = (RQD/Jn)·(Jr/Ja)₀·(Jwice/SRFslope). Faktor orientasi O memakai set penentu dari kinematik.
- Isian tambahan di halaman Hasil: Jwice (lingkungan dan air) dan SRFa, SRFb, SRFc (SRFslope = nilai terbesar). Semua dipilih dengan tap, berdasarkan tabel Bar & Barton.
- Sudut lereng stabil β = 20·log10(Q-slope) + 65°, dibandingkan dengan dip lereng terukur sebagai cek desain.

### 8.10 Urutan pembangunan (usulan Claude)

v2 dibangun dalam tiga tahap. Setiap tahap bisa dipakai begitu selesai:
1. Hitungan stasiun (RMR, SMR, Q, GSI/HB, kinematik) dan kesimpulan, beserta Excel berumus.
2. Kalkulator dan konversi (§8.8) serta Q-slope (§8.9).
3. Ringkasan 16:9 dan scanline.

## 9. Pertanggungjawaban

- **Rincian di aplikasi**: untuk tiap hasil, ada tabel baris parameter, nilai masukan, rating, sumber (penulis, tahun, tabel), dan tanda "asumsi" kalau berlaku.
- **Keterangan isian**: setiap pilihan kelas di layar input bisa diketuk untuk melihat definisi kelas dan sumbernya.
- **Halaman Metode dan Referensi**: semua rumus, tabel bobot, nilai default, dan daftar pustaka lengkap.
- **Excel berumus** (di `data.xlsx` hasil ekspor, sheet tambahan):
  - `Tabel_Rating`: semua tabel bobot dalam bentuk batas dan nilai, dengan kolom sumber. Inilah tempat pembobotan versi pengguna.
  - `RMR`, `SMR`, `Q`, `HoekBrown`, `Kinematik`, `Scanline`: satu baris per stasiun (SMR dan kinematik: satu baris per set atau pasangan set). Rating dihitung dengan rumus Excel (LOOKUP/IF/EXP) yang merujuk ke `Tabel_Rating` dan ke sel masukan. Tidak ada angka hasil yang ditulis mati.
  - `Kesimpulan`: teks akhir per stasiun (nilai, bukan rumus).
- **Verifikasi otomatis**: tes menghitung ulang workbook dengan mesin spreadsheet (LibreOffice headless atau sejenisnya), lalu membandingkannya dengan hasil aplikasi untuk data latihan, dengan toleransi 1e-9. Tes juga mencakup contoh soal yang sudah diterbitkan untuk RMR, SMR, Q, dan Hoek-Brown, dengan sumbernya dicatat di tes.

## 10. Kesimpulan otomatis

Teks disusun dari hasil hitungan dengan kalimat teknis formal, ringkas, dan istilah asing dicetak miring:

- **Temuan**: litologi, pelapukan, kekuatan, set kekar (orientasi rata-rata, jumlah, kondisi), air tanah, dan catatan lapangan.
- **Analisis**: nilai dan kelas RMR, SMR (set penentu), Q, GSI, dan Hoek-Brown, lengkap dengan asumsi.
- **Potensi**: jenis longsoran dari kinematik dan SMR, disertai set atau pasangan set penyebabnya.
- **Rekomendasi**: rentang tindakan menurut Romana untuk SMR terendah (tanpa perlakuan atau *scaling*; perlindungan; perkuatan; beton; drainase; gali ulang), ditambah hal khusus dari temuan (misalnya drainase kalau basah, *scaling* kalau ada blok lepas). Rentang Romana harus dicek ke sumber.

Teks bisa diedit dan disimpan di stasiun. Kalau hitungan berubah setelah teks diedit, aplikasi menampilkan "Hitungan berubah. Perbarui teks?" dan tidak menimpa otomatis.

## 11. Tampilan

- **Halaman Hasil** per stasiun, dibuka dari halaman stasiun. Isinya kartu nilai (RMR, SMR, Q, GSI, dengan kelas), kinematik, stereonet dengan zona, rincian per hitungan yang bisa dibuka, dan kesimpulan yang bisa diedit. Ada juga isian parameter analisis: φ, batas lateral, SRF, mi, dan D.
- **Ringkasan 16:9** per stasiun: foto bergaris, roset, stereonet, kartu nilai, dan empat bagian kesimpulan. Disimpan sebagai PNG (1920×1080). PDF dibuat lewat cetak browser (CSS print), tanpa library tambahan.
- **Scanline**: isian pita di halaman stasiun dan kolom "jarak pada pita" di halaman kekar.
- **Metode dan Referensi**: diakses dari Pengaturan dan dari setiap rincian.
- Gaya tampilan tetap seperti v1.

## 12. Ekspor

ZIP v1 ditambah:
- sheet berumus di `data.xlsx` (§9)
- `ringkasan/<stasiun>.png`
- `kesimpulan.txt` berisi semua stasiun, untuk disalin

`sesi.json` menyimpan parameter analisis dan teks kesimpulan.

## 13. Diserahkan ke pembangun

- Tata letak rinci halaman Hasil dan ringkasan, mengikuti gaya v1.
- Pemilihan contoh soal terbitan untuk tes.
- Cara menulis rumus Excel, asal bisa dihitung ulang oleh LibreOffice dan Excel.
- Kalimat pola kesimpulan.

## 13a. Keputusan Claude hasil pemeriksaan dokumen (bisa diubah pengguna)

- **Kondisi per set**: satu set berisi beberapa pengukuran yang kelasnya bisa berbeda. Nilai set diambil dari kelas yang paling sering muncul (modus). Kalau seri, dipilih kelas yang lebih buruk.
- **Set kritis tanpa orientasi lereng**: SMR tidak bisa dihitung, jadi set kritis untuk RMR dipilih dari set dengan jumlah rating kondisi terendah, dan diberi tanda.
- **Hitungan memakai set yang sudah diterapkan** (`j.set`), bukan usulan pengelompokan yang belum disetujui.
- **Baji dibentuk dari pasangan set**, bukan dari kekar acak.
- **Mesin verifikasi Excel**: LibreOffice headless (tersedia di lingkungan pembangunan).

## 14. Data latihan

`Latihan_RockMass_dummy.zip` (4 stasiun, sudah dikirim) menjadi data tes ujung-ke-ujung. Kasusnya: ST-01 bidang, ST-02 toppling, ST-03 baji, ST-04 cleat dan bidang perlapisan. Generator berada di `tests/fixtures/` supaya bisa dibuat ulang.
