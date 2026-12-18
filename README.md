# Rock Mass · Data Lapangan (v1)

Aplikasi input data massa batuan di lapangan: data lereng dan kekar, foto singkapan dengan garis kekar, lalu ekspor ke ZIP (Excel + CSV + foto + JSON). Jalan offline di tablet Android dan laptop.

## Pasang ke tablet

1. Buka https://muslimsyaban.github.io/rockmass/ di Chrome saat ada internet.
2. Menu ⋮ → **Tambahkan ke layar utama** / **Instal aplikasi**.
3. Buka sekali lagi dari ikon. Setelah itu aplikasi jalan tanpa sinyal.
4. Uji dengan mode pesawat: buka aplikasi, isi satu stasiun, lalu ekspor.

Update aplikasi terambil otomatis saat ada internet dan aktif ketika aplikasi dibuka berikutnya.

## Alur pakai

1. **+ Stasiun**: isi lokasi (GPS atau manual), lereng, material, GSI.
2. **+ Kekar**: isi orientasi dan kondisi. **Salin** = pengukuran baru dari set yang sama, dengan isian kondisi yang sama.
3. **Ambil foto**: pilih set kekar, lalu tarik garis dengan jari. Untuk zoom pakai dua jari. Untuk memilih garis, ketuk **Geser / pilih** lalu ketuk garisnya.
4. **Ekspor ZIP**: bagikan ke WA/Drive atau simpan ke Download.
5. **Sesi baru**: menghapus semua data di tablet. Kalau sesi belum diekspor, aplikasi memberi peringatan dulu.

Data tersimpan otomatis. Kalau aplikasi tertutup tidak sengaja, sesi kembali saat dibuka lagi.

## Tiga menu

Saat dibuka, aplikasi menampilkan tiga pilihan:

- **Input data**: alat lapangan. Catat stasiun, kekar, dan foto singkapan. Tampilannya sederhana supaya cepat dipakai di tab.
  - **Ukur pakai sensor HP**: tempel punggung HP ke bidang kekar, tahan diam, tap layar. Dip direction/dip langsung tersimpan sebagai kekar berikutnya (sumbernya tercatat "sensor HP" di Excel). Tap ditolak kalau HP masih bergerak. Layar dijaga tetap menyala selama mengukur. Jalan offline, tanpa GPS. Pakai Chrome; buka lewat https.
  - **Kalibrasi kompas HP** di Pengaturan: ukur satu bidang dengan kompas manual dan HP, simpan selisihnya. Koreksi dipakai untuk semua bacaan berikutnya di HP itu.
- **Kalkulator**: konversi hasil uji. Triaxial ke σci, mi, c, φ (dengan grafik); Hoek-Brown ke Mohr-Coulomb setara untuk lereng, σcm, dan Erm; c, φ ke UCS; point load ke UCS; Schmidt hammer ke UCS; satuan dan berat isi. Setiap alat menampilkan rumus dan sumbernya.
- **Olah data**: ruang analisis, paling nyaman di laptop. Langkah Analisis menampilkan posisi stasiun pada skala RMR, SMR, Q, dan bagan GSI. Langkah Kesimpulan diawali ringkasan sederhana (stabil, stabil sebagian, tidak stabil) untuk pembaca non-geoteknik.
  - Di kiri ada daftar stasiun dan **Ringkasan sesi** (grafik RMR dan SMR semua stasiun, plus tabel).
  - Setiap stasiun punya tiga langkah yang selalu terlihat di atas:
    1. **Set kekar**: stereonet dan roset, tombol *Kelompokkan otomatis*, dan set per kekar yang bisa diatur manual di tabel.
    2. **Analisis**: nilai RMR, SMR, Q, dan GSI; parameter analisis; stereonet kinematik dengan zona longsoran; grafik rating RMR dan SMR per set; rincian perhitungan beserta sumbernya.
    3. **Kesimpulan**: teks A-D bisa diubah di kiri, pratinjau di kanan, dan tombol *Salin teks* untuk PPT.
  - **Buka ZIP** dan **Ekspor ZIP** ada di bawah daftar stasiun.

Tombol **i** di setiap pilihan kelas (Input data) menampilkan definisi kelas dan sumbernya. Rumus lengkap ada di **Metode dan referensi**.

## Isi ZIP

- `data.xlsx`: sheet Stasiun, Kekar (satu baris per kekar), Foto, Info (format orientasi + sumber tabel)
- `csv/*.csv`: isi yang sama, UTF-8. Kalau Excel berbahasa Indonesia salah membaca koma, buka `data.xlsx` saja.
- `foto/<stasiun>_<foto>.jpg` dan `_garis.jpg`
- `sesi.json`: data lengkap, untuk dibuka ulang di perangkat lain
- `kesimpulan.txt`: Temuan, Analisis, Potensi, Rekomendasi semua stasiun, siap disalin
- Di `data.xlsx` ada sheet tambahan `Tabel_Rating`, `RMR`, `SMR`, `Q`, `HoekBrown`, `Kinematik`, dan `Kesimpulan`. Rating di sheet-sheet itu berupa **rumus Excel** yang mengambil bobot dari `Tabel_Rating`. Kalau satu bobot diubah, hasilnya ikut berubah. Kolom `..._aplikasi` berisi nilai dari aplikasi sebagai pembanding.

Orientasi selalu diekspor sebagai `dip_dir`/`dip`. Kolom `orientasi_input` berisi format yang dipilih di Pengaturan.

## Catatan teknis

- Tanpa build step. Cukup taruh semua file di hosting statis HTTPS (GitHub Pages).
- Tes logika: `npm test`. Cocokkan rumus Excel dengan aplikasi (butuh LibreOffice): `python3 tests/xlsx_crosscheck.py`. Tes ujung-ke-ujung: `python3 tests/e2e_offline.py` dan `python3 tests/e2e_v2.py`.
- Kalau ada file yang diubah, naikkan `CACHE` di `sw.js` supaya tablet mengambil versi baru.
- Tabel pilihan dan nilai UCS literatur ada di `js/tables.js`, lengkap dengan sumbernya.
