# Desain: Aplikasi Data Lapangan Massa Batuan (v1)

Tanggal: 2026-12-11 · Pengguna: Muhammad Muslim Syaban (Foreman Geotek, PT Ganda Alam Makmur)

## 1. Tujuan dan alasan

Alur kerja sekarang: data dicatat di buku saat di lapangan (pagi–siang), diketik ulang ke Excel dan dihitung manual (sore–malam), lalu presentasi disusun besok paginya. Satu lereng menghabiskan lebih dari satu hari. Pemborosan terbesar ada dua: data ditulis dua kali, dan posisi kekar terlupa karena foto dan sketsa saja tidak cukup.

v1 hanya mengurus **pengambilan data lapangan**. Data diisi langsung di tablet saat di lereng, kekar digambar di atas foto singkapan, lalu semuanya diekspor ke Excel. Dari data mentah itu pengolahan bisa cepat. Hitungan dan kesimpulan masuk v2.

## 2. Sasaran

- Input data lereng dan kekar di tablet Android, offline, dengan jari. Sebagian besar isian dipilih dengan tap, bukan diketik.
- Foto singkapan diambil di aplikasi, lalu garis kekar digambar dengan jari. Tiap garis terhubung ke satu data kekar.
- Ekspor ke Excel (+ foto) sebagai data mentah.
- Isian sudah mencakup semua parameter yang nanti dibutuhkan RMR89, SMR, Q, dan GSI, supaya v2 tidak perlu ambil data ulang.
- Aplikasi yang sama juga jalan di laptop.

## 3. Bukan sasaran v1

- Hitungan RMR/SMR/Q, kesimpulan, grafik, stereonet, dan presentasi (masuk v2).
- Scanline (menyusul).
- Multi-pengguna, sinkronisasi, dan server. v1 hanya untuk satu orang.
- Mengukur orientasi pakai sensor HP. Orientasi tetap dibaca dari kompas.

## 4. Anti-sasaran (gagal walau secara teknis jalan)

- Input di lapangan lebih lambat daripada menulis di buku.
- Data satu hari lapangan hilang karena aplikasi tertutup tidak sengaja.
- Hasil ekspor tidak bisa langsung diolah di Excel (kolom berantakan, orientasi tercampur format).
- Garis di foto tidak bisa dicocokkan lagi ke data kekarnya.

## 5. Batasan

- Tablet Android (Chrome). Juga harus nyaman di HP dan laptop.
- Tanpa sinyal di pit. Internet hanya ada saat pemasangan dan update.
- Dipakai di bawah terik matahari dan kadang dengan jari kotor, jadi butuh kontras tinggi dan tombol besar.
- Antarmuka berbahasa Indonesia. Istilah teknis asing dibiarkan apa adanya (*dip*, *bedding*, *infilling*, dst.).

## 6. Pendekatan yang ditimbang

| Opsi | Kelebihan | Kekurangan |
|---|---|---|
| **A. Web app terpasang (PWA)** — dipilih | Satu kode untuk tablet dan laptop; offline; update tanpa pasang ulang; grafik v2 di laptop jadi mudah | Data tinggal di penyimpanan browser |
| B. APK Android asli | Data tersimpan aman sebagai file | Versi PC harus dibuat terpisah; update harus pasang ulang APK |
| C. KoboToolbox / ODK | Jadi dalam sehari | Garis di foto tidak terhubung ke data; hitungan dan grafik di luar aplikasi |

Pengguna memilih **A**. Risiko hilangnya data browser tidak jadi masalah karena memang itu yang diinginkan: aplikasi berperan seperti kalkulator, dan data disimpan permanen lewat ekspor.

## 7. Keputusan pengguna

- **Perilaku seperti kalkulator:** buka aplikasi = mulai bersih. Data permanen ada di file ekspor.
- **Orientasi:** ada pilihan di pengaturan, *dip direction/dip* atau *strike/dip*. Di dalam aplikasi disimpan dalam satu format, dan ekspor selalu menyertakan *dip direction/dip*.
- **UCS bertahap**, dengan sumber yang tercatat:
  1. Estimasi lapangan: tap kelas kekuatan ISRM R0–R6 (uji palu/pisau).
  2. Nilai literatur per litologi diisi otomatis dan diberi label "asumsi".
  3. Nilai lab/data bor diisi nanti dan menimpa nilai sebelumnya.
- **GSI:** cukup tap di bagan. Ada bagan standar (Hoek–Marinos) dan bagan batuan heterogen (Marinos & Hoek, untuk perselingan sandstone/mudstone).
- **Pengguna:** hanya dia sendiri untuk sekarang. Tim diajari nanti kalau aplikasinya sudah bagus.

## 8. Isian data

**Sesi** (satu hari lapangan) → beberapa **stasiun/lereng** → tiap stasiun punya beberapa **kekar** dan **foto**.

**Stasiun/lereng**
- ID stasiun (otomatis, bisa diubah), pit (Utara/Selatan), blok, tanggal-jam (otomatis), GPS (otomatis + nilai akurasi, bisa diisi manual)
- Orientasi lereng, tinggi lereng (m), jenis lereng (*highwall/lowwall/sidewall/disposal/lainnya*)
- Metode penggalian (untuk F4 SMR): lereng alami, *presplitting*, *smooth blasting*, peledakan normal, peledakan kurang baik, gali mekanis
- Litologi (pilihan + isian bebas), tingkat pelapukan (ISRM W1–W6)
- Kekuatan: kelas R0–R6, nilai UCS (MPa) + sumber (estimasi/literatur/lab), PLI/Schmidt (opsional)
- RQD (opsional; ada isian Jv untuk estimasi), kondisi air tanah (kering/lembab/basah/menetes/mengalir)
- GSI (tap bagan), catatan bebas

**Tiap kekar/bidang diskontinuitas**
- Nomor pengukuran otomatis (K1, K2, …); set boleh kosong dan diisi setelah pengelompokan dari diagram roset (keputusan pengguna 2026-12-11); jenis bidang
- Orientasi (sesuai format di pengaturan, dengan validasi rentang 0–360 / 0–90)
- Spasi, persistensi, bukaan, kekasaran (deskriptif + JRC opsional), *infilling* (jenis + tebal), pelapukan bidang, air
- Q: Jr dan Ja (tap, opsional)
- Catatan

Kelas-kelas pilihan mengikuti tabel Bieniawski 1989, Romana 1985, Barton/NGI, dan ISRM. Sumbernya dicantumkan di aplikasi supaya pengguna bisa mengecek dan menyesuaikan.

## 9. Foto + garis kekar

- Foto diambil dari kamera atau galeri. Bisa beberapa foto per stasiun.
- Pilih kekar, lalu tarik garis (atau polyline) dengan jari. Warna mengikuti set, dan labelnya ditaruh di ujung garis.
- Tap garis untuk melihat data kekar. Garis bisa diubah atau dihapus. Zoom/pan untuk presisi.
- Koordinat garis disimpan relatif terhadap ukuran foto, jadi tetap pas di layar berbeda.
- Garis cuma penanda posisi. Orientasi tetap dari kompas.

## 10. Ekspor

Satu file `.zip` per sesi:
- `data.xlsx`: sheet Stasiun, Kekar (satu baris per kekar, ada ID stasiun), Foto, dan Info (format orientasi, versi aplikasi, sumber tabel).
- Foto asli dan foto yang sudah bergaris (JPG).
- `sesi.json`: data lengkap, supaya v2 bisa memuat ulang sesi untuk dihitung di laptop.

Ekspor juga tersedia dalam bentuk CSV per sheet. Nama file: `RockMass_<tanggal>_<pit>.zip`. Di Android, file dibagikan lewat menu share (WA/Drive) atau disimpan ke folder Download.

## 11. Masa hidup data (keputusan Claude, perlu dikonfirmasi)

Android sering menutup tab browser di latar belakang, misalnya saat ada telepon, kamera, atau baterai lemah. Kalau "buka = bersih" diterapkan apa adanya, data setengah hari bisa hilang (anti-sasaran §4). Usulan:

- Sesi yang sedang berjalan disimpan sementara di perangkat, dan otomatis kembali kalau aplikasi tertutup tidak sengaja.
- Data baru dihapus saat pengguna menekan **"Sesi baru"**. Kalau sesi belum diekspor, aplikasi memberi peringatan dulu.
- Dengan begitu, dari sisi pengguna tetap seperti kalkulator: selesai, ekspor, lalu mulai bersih.

## 12. Teknologi (keputusan Claude)

- HTML/CSS/JS biasa tanpa framework, ditambah *manifest* dan *service worker* untuk offline dan pemasangan.
- Library: SheetJS (xlsx) dan JSZip, keduanya disertakan dalam paket supaya tetap jalan offline.
- Penyimpanan sementara sesi: IndexedDB (karena ukuran foto).
- Hosting statis gratis (GitHub Pages) supaya bisa dipasang ke tablet. Butuh HTTPS untuk kamera dan GPS. Pengguna belum punya akun GitHub; akun dibuat saat tahap pemasangan (langkah terakhir), bukan syarat untuk mulai membangun. Pengujian selama pembangunan dilakukan di server lokal.
- Prinsip tampilan v1: layar input sederhana dan fungsional. Tampilan yang dimaksimalkan (grafik, laporan) baru dikerjakan di v2.
- Ada satu tes kecil untuk konversi orientasi dan isi ekspor.

## 12a. Offline (permintaan pengguna)

- Dipasang sekali saat ada internet. Setelah itu semua bagian aplikasi (layar, library, tabel rating) tersimpan di perangkat.
- Di pit tanpa sinyal: input, kamera, gambar garis, GPS (satelit, tidak butuh sinyal), dan ekspor tetap jalan.
- Internet hanya dibutuhkan untuk update aplikasi. Update tidak pernah memblokir pemakaian.
- Uji wajib: mode pesawat di tablet, lalu jalankan satu sesi penuh sampai ekspor.

## 12b. Tampilan: tidak boleh terlihat buatan AI (permintaan pengguna)

Pengguna ingin hasilnya terasa seperti alat kerja yang dibuat sendiri, bukan template AI.

Yang dihindari:
- gradasi ungu/biru, kartu membulat dengan bayangan lembut, efek kaca
- emoji dan ikon dekoratif
- kalimat basa-basi ("Ayo mulai!", "Berhasil! 🎉"), judul besar di tengah layar
- huruf "AI default" (Inter, Poppins) dan jarak antarbagian yang longgar

Arah tampilan (keputusan Claude, bisa diubah):
- Mirip buku lapangan atau formulir teknis: latar terang seperti kertas, garis tabel tipis, isian rapat
- Satu aksen hijau tua yang dekat dengan warna MPE, plus merah untuk peringatan
- Huruf sistem perangkat; angka pakai huruf berlebar sama (monospace) supaya kolom lurus
- Label singkat ala form lapangan: "Dip Dir", "Spasi (m)", "Bukaan (mm)", "Infilling"
- Pesan singkat dan teknis: "Tersimpan", "Belum diekspor", "GPS ±8 m"
- Tombol besar untuk jari (minimal 48 px), kontras tinggi untuk terik matahari

## 13. Diserahkan ke pembangun

- Tata letak layar dan urutan isian. Prinsipnya: isian yang paling sering dipakai ada di atas, dan bisa disalin dari kekar sebelumnya ("sama seperti J1").
- Tabel nilai UCS literatur per litologi, dengan sumber yang dicantumkan.
- Kompresi foto, dengan batas sekitar 2–3 MB per foto.

## 13a. Tambahan v1 (permintaan pengguna 2026-12-11)

- Roset strike (10°) dan stereonet pole (equal-area, belahan bawah, bidang lereng sebagai garis putus-putus) per stasiun, di layar dan sebagai PNG di `grafik/` dalam ZIP.
- Pengelompokan set otomatis: kumpulan pole terpadat dalam jendela 20°, minimal 3 kekar, diulang untuk sisa data. Hasil berupa usulan; set baru tersimpan setelah pengguna menekan "Terapkan".
- Buka ZIP: ekspor dari satu perangkat bisa dibuka di perangkat lain (misalnya tab ke laptop) untuk dilanjutkan.

## 14. v2 (catatan, bukan bagian v1)

Hitungan RMR89/SMR/Q, kesimpulan, stereonet dan analisis kinematik, grafik, bahan presentasi dengan template MPE, scanline, dan muat ulang `sesi.json` di laptop.
