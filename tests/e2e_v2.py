"""E2E for v2 analysis: practice ZIP -> group sets -> Hasil page -> edit conclusion -> export.
Run: python3 tests/e2e_v2.py"""
import asyncio, os, subprocess, sys, tempfile, time, zipfile
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8797
URL = f'http://localhost:{PORT}/'
FIX = os.path.join(ROOT, 'tests/fixtures/Latihan_RockMass_dummy.zip')


async def run():
    tmp = tempfile.mkdtemp()
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 412, 'height': 915}, accept_downloads=True)
        pg = await ctx.new_page()
        errors = []
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(URL)
        await pg.wait_for_selector('text=Belum ada stasiun')
        await pg.set_input_files('label:has-text("Buka ZIP") input', FIX)
        await pg.wait_for_selector('text=ZIP dibuka, 4 stasiun')

        # ST-02 untouched: no sets yet
        await pg.click('.list a >> nth=1')
        await pg.click('text=Lihat hasil analisis')
        await pg.wait_for_selector('text=Kelompokkan set dulu')
        await pg.click('#back'); await pg.click('#back')

        # ST-01: group, apply, analyse
        await pg.click('.list a >> nth=0')
        await pg.click('text=Kelompokkan set otomatis')
        await pg.click('text=Terapkan set ini')
        await pg.click('text=Lihat hasil analisis')
        await pg.wait_for_selector('.card-val')
        rmr = await pg.inner_text('[data-card=rmr]')
        assert '51' in rmr and 'III' in rmr, rmr
        assert 'V' in await pg.inner_text('[data-card=smr]')
        assert 'longsoran bidang' in (await pg.inner_text('[data-group=kinematik]')).lower()

        # edit the recommendation, then change a joint: text kept, stale banner shown
        await pg.click('text=Ubah teks kesimpulan')
        await pg.fill('textarea[data-sec=rekomendasi]', 'Rekomendasi saya sendiri.')
        await pg.press('textarea[data-sec=rekomendasi]', 'Tab')
        await pg.click('#back')
        await pg.click('table tr.go >> nth=0')
        dip = await pg.input_value('[data-orient=j][data-part=b]')
        await pg.fill('[data-orient=j][data-part=b]', str(int(dip) + 2))
        await pg.press('[data-orient=j][data-part=b]', 'Tab')
        await pg.click('#back')
        await pg.click('text=Lihat hasil analisis')
        await pg.wait_for_selector('text=Hitungan berubah')
        assert 'Rekomendasi saya sendiri.' in await pg.inner_text('[data-group=kesimpulan]')

        # analysis parameter: friction 45 removes planar potential
        await pg.fill('[data-obj=an][data-field=phi]', '45'); await pg.press('[data-obj=an][data-field=phi]', 'Tab')
        await pg.wait_for_timeout(200)
        assert 'longsoran bidang' not in (await pg.inner_text('[data-group=kinematik] .pot')).lower()
        await pg.fill('[data-obj=an][data-field=phi]', ''); await pg.press('[data-obj=an][data-field=phi]', 'Tab')

        # info on a choice shows class definitions and source
        await pg.click('#back')
        await pg.click('table tr.go >> nth=0')
        await pg.click('[data-act=info][data-key=RMR_SPACING]')
        await pg.wait_for_selector('.infobox:has-text("Bieniawski")')
        await pg.click('#back'); await pg.click('#back')

        # methods page
        await pg.click('text=Pengaturan')
        await pg.click('text=Metode dan referensi')
        txt = await pg.inner_text('main')
        assert 'Bieniawski' in txt and 'Romana' in txt and 'Hoek' in txt
        await pg.click('#back'); await pg.click('#back')

        async with pg.expect_download() as dl:
            await pg.click('text=Ekspor ZIP')
        d = await dl.value
        zp = os.path.join(tmp, d.suggested_filename)
        await d.save_as(zp)
        await b.close()

    assert not errors, errors
    z = zipfile.ZipFile(zp)
    assert 'kesimpulan.txt' in z.namelist()
    t = z.read('kesimpulan.txt').decode('utf-8-sig')
    assert 'Rekomendasi saya sendiri.' in t and 'A.1 ' in t, t[:300]
    import openpyxl, io
    wb = openpyxl.load_workbook(io.BytesIO(z.read('data.xlsx')))
    assert {'RMR', 'SMR', 'Q', 'HoekBrown', 'Kinematik', 'Tabel_Rating', 'Kesimpulan'} <= set(wb.sheetnames), wb.sheetnames
    print('E2E V2 PASS')


if __name__ == '__main__':
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    try:
        asyncio.run(run())
    finally:
        srv.terminate()
