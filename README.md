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

## Isi ZIP

- `data.xlsx`: sheet Stasiun, Kekar (satu baris per kekar), Foto, Info (format orientasi + sumber tabel)
- `csv/*.csv`: isi yang sama, UTF-8. Kalau Excel berbahasa Indonesia salah membaca koma, buka `data.xlsx` saja.
- `foto/<stasiun>_<foto>.jpg` dan `_garis.jpg`
- `sesi.json`: data lengkap, untuk dimuat ulang di v2

Orientasi selalu diekspor sebagai `dip_dir`/`dip`. Kolom `orientasi_input` berisi format yang dipilih di Pengaturan.

## Catatan teknis

- Tanpa build step. Cukup taruh semua file di hosting statis HTTPS (GitHub Pages).
- Tes logika: `npm test`. Tes ujung-ke-ujung offline: `python3 tests/e2e_offline.py`.
- Kalau ada file yang diubah, naikkan `CACHE` di `sw.js` supaya tablet mengambil versi baru.
- Tabel pilihan dan nilai UCS literatur ada di `js/tables.js`, lengkap dengan sumbernya.
