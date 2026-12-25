# Rock Mass: catatan untuk Claude

Pencatat dan pengolah data massa batuan: PWA yang jalan tanpa sinyal, tanpa server dan tanpa langkah build. README.md menjelaskan cara pakainya, rancangannya di `docs/superpowers/specs/`. Di sini hal yang tidak terlihat dari kodenya.

## Alur data
- Satu sesi tersimpan di IndexedDB `rockmass` (`store.js`): datanya satu objek, fotonya terpisah. `touched()` di `app.js` menyimpan 300 ms setelah perubahan terakhir. "Sesi baru" menghapus semuanya.
- `model.js` bentuk data, `tables.js` pilihan isian dan sumbernya, `rating.js` semua bobot. Bobot hanya ada di `rating.js`; hitungan dan Excel membaca dari sana.
- `analysis.js` menjalankan RMR, SMR, Q, Hoek-Brown, dan kinematik untuk satu stasiun. Hasilnya dipakai `olah.js` (layar), `conclusion.js` (teks A sampai D), dan `workbook.js` (rumus Excel).

## Yang mudah salah
- Berkas apa pun berubah: naikkan `CACHE` di `sw.js`. Berkas baru: tambahkan ke `FILES` di sana. Kalau lupa, tablet tetap memakai versi lama.
- Aplikasi ini juga dipakai mosz map, yang mengambil `main` saat dirakit dan membukanya dalam bingkai di `#/st/<id>`. Yang dipakai dari luar: nama dan isi IndexedDB, `loadSession`, `saveSession`, `newSession`, `addStation`, `station.pointId`, rute `#/st/`, dan jeda simpan 300 ms. Sebelum mengubahnya, periksa `web/js/views/rockmass.js` dan `web/js/rockmasslink.js` di repo mosz-map. Perubahan di sini baru sampai ke APK setelah mosz map dirakit lagi.
- Di APK, kode ini jalan di WebView lama (Chrome 91 sampai 110).
- Data yang kurang ditulis sebagai kurang (`missing`), tidak diisi nilai bawaan diam-diam. Setiap bobot dan rumus menyebut sumbernya.
- Orientasi disimpan dan diekspor sebagai dip direction/dip; format lain hanya tampilan. Waktu di ekspor memakai jam setempat.
- Kolom rating di Excel berupa rumus yang membaca `Tabel_Rating`. Kolom `..._aplikasi` adalah pembandingnya.

## Uji
- `npm test`, beberapa detik.
- `python3 tests/e2e_offline.py`, `e2e_v2.py`, dan `e2e_sensor.py` (Playwright).
- Setelah mengubah hitungan atau Excel: `python3 tests/xlsx_crosscheck.py` (butuh LibreOffice).

## Rilis
- Push ke `main` langsung tayang di GitHub Pages dan terambil otomatis oleh tablet. Kerjakan di cabang dulu.
- Repo ini publik: jangan menyimpan data tambang atau foto asli.

## Gaya
- Komentar kode berbahasa Inggris, hanya untuk alasannya. Teks di layar dan pesan commit berbahasa Indonesia.
- Tanpa kerangka kerja. Pustaka ada di `vendor/`.
