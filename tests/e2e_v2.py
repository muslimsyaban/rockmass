"""E2E for Olah data (v2 analysis) on a laptop-size screen.
Run: python3 tests/e2e_v2.py"""
import asyncio, io, os, subprocess, sys, tempfile, time, zipfile
import openpyxl
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8797
URL = f'http://localhost:{PORT}/'
FIX = os.path.join(ROOT, 'tests/fixtures/Latihan_RockMass_dummy.zip')
SHOTS = os.environ.get('SHOTS', tempfile.gettempdir())


async def run():
    tmp = tempfile.mkdtemp()
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 1366, 'height': 768}, accept_downloads=True)
        pg = await ctx.new_page()
        errors = []
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(URL)
        await pg.wait_for_selector('.l-tile')
        assert await pg.locator('.l-tile').count() == 3
        await pg.click('.l-tile:has-text("Olah data")')
        await pg.set_input_files('.side label:has-text("Buka ZIP") input', FIX)
        await pg.wait_for_function("document.querySelectorAll('.side-st').length === 4")

        # ST-02 not grouped: step 1 opens, its main action is on screen without scrolling
        await pg.click('.side-st >> nth=1')
        await pg.wait_for_selector('.step.on:has-text("Set kekar")')
        box = await pg.locator('text=Kelompokkan otomatis').bounding_box()
        assert box['y'] + box['height'] < 768, box
        await pg.click('.step:has-text("Analisis")')
        await pg.wait_for_selector('text=Set kekar belum dikelompokkan')

        # ST-01: group and apply, page stays on step 1 with the joint table
        await pg.click('.side-st >> nth=0')
        await pg.click('text=Kelompokkan otomatis')
        await pg.click('text=Terapkan set ini')
        await pg.wait_for_selector('text=Daftar kekar')
        assert (await pg.evaluate('location.hash')).endswith('/set')
        assert await pg.locator('.step.done:has-text("Set kekar")').count() == 1
        await pg.click('text=Lanjut ke Analisis')
        await pg.wait_for_selector('.card-val')
        rmr = await pg.inner_text('[data-card=rmr]')
        assert '51' in rmr and 'III' in rmr, rmr
        assert 'V' in await pg.inner_text('[data-card=smr]')
        assert 'longsoran bidang' in (await pg.inner_text('[data-group=kinematik]')).lower()
        assert await pg.locator('[data-zone=bidang]').count() == 1
        # classification scales: the station marker sits on the RMR, SMR and Q bars
        assert await pg.locator('[data-marker="51"]').count() >= 1
        assert await pg.locator('[data-marker="1.24"]').count() == 1
        assert await pg.locator('[data-on="1"]').count() <= 1
        await pg.screenshot(path=os.path.join(SHOTS, 'analisis.png'), full_page=True)

        # parameter: friction 45 removes the planar potential, then back to default
        await pg.fill('[data-obj=an][data-field=phi]', '45'); await pg.press('[data-obj=an][data-field=phi]', 'Tab')
        await pg.wait_for_timeout(200)
        assert 'longsoran bidang' not in (await pg.inner_text('[data-group=kinematik] .pot')).lower()
        await pg.fill('[data-obj=an][data-field=phi]', ''); await pg.press('[data-obj=an][data-field=phi]', 'Tab')

        # manual set change from the joint table
        await pg.click('.step:has-text("Set kekar")')
        await pg.select_option('select[data-act-change=setJoint] >> nth=0', '')
        await pg.wait_for_timeout(150)
        assert await pg.input_value('select[data-act-change=setJoint] >> nth=0') == ''
        await pg.select_option('select[data-act-change=setJoint] >> nth=0', 'J1')

        # conclusion: edit, then change a joint in Input data -> text kept, warning shown
        await pg.click('.step:has-text("Kesimpulan")')
        await pg.fill('textarea[data-sec=rekomendasi]', 'Rekomendasi saya sendiri.')
        await pg.press('textarea[data-sec=rekomendasi]', 'Tab')
        await pg.wait_for_selector('.plain')
        assert 'Tidak stabil' in await pg.inner_text('.plain')
        await pg.screenshot(path=os.path.join(SHOTS, 'kesimpulan.png'), full_page=True)
        await pg.click('text=Ubah data lapangan')
        await pg.click('table tr.go >> nth=0')
        await pg.click('[data-act=info][data-key=RMR_SPACING]')
        await pg.wait_for_selector('.infobox:has-text("Bieniawski")')
        dip = await pg.input_value('[data-orient=j][data-part=b]')
        await pg.fill('[data-orient=j][data-part=b]', str(int(dip) + 2))
        await pg.press('[data-orient=j][data-part=b]', 'Tab')
        await pg.click('#back')
        await pg.click('text=Buka di Olah data')
        await pg.click('.step:has-text("Kesimpulan")')
        await pg.wait_for_selector('text=Hitungan berubah')
        assert 'Rekomendasi saya sendiri.' in await pg.inner_text('[data-group=kesimpulan]')

        # overview lists every station; methods page from the menu
        await pg.click('.side-home')
        await pg.wait_for_selector('.o-table tr.go')
        assert await pg.locator('.o-table tr.go').count() == 4
        await pg.goto(URL + '#/metode')
        txt = await pg.inner_text('main')
        assert 'Bieniawski' in txt and 'Romana' in txt and 'Hoek' in txt
        await pg.goto(URL + '#/olah')
        async with pg.expect_download() as dl:
            await pg.click('.side button:has-text("Ekspor ZIP")')
        d = await dl.value
        zp = os.path.join(tmp, d.suggested_filename)
        await d.save_as(zp)

        # calculators: triaxial gives σci, mi, c, φ and a chart; HB to MC gives c′ φ′
        await pg.goto(URL + '#/kalkulator')
        assert await pg.locator('.c-tools .l-tile').count() == 6
        await pg.click('.c-tools .l-tile >> nth=0')
        for i, (s3, s1) in enumerate([(0, 60), (5, 95), (10, 120), (20, 160)]):
            await pg.fill(f'[data-key=s3-{i}]', str(s3)); await pg.fill(f'[data-key=s1-{i}]', str(s1))
        await pg.wait_for_selector('#calc-out [data-env=hb]')
        assert await pg.locator('#calc-out [data-pt]').count() == 4
        assert 'mi' in await pg.inner_text('#calc-out')
        await pg.screenshot(path=os.path.join(SHOTS, 'triaxial.png'), full_page=True)
        await pg.goto(URL + '#/kalkulator/hbmc')
        for k, v in {'sigci': 30, 'gsi': 45, 'mi': 7, 'H': 40}.items():
            await pg.fill(f'[data-key={k}]', str(v))
        assert 'kPa' in await pg.inner_text('#calc-out')
        await pg.goto(URL + '#/kalkulator/schmidt'); await pg.fill('[data-key=r]', '35')
        assert 'batuan keras' in await pg.inner_text('#calc-out')
        await pg.goto(URL + '#/olah')

        # phone width: the workspace still works
        await pg.set_viewport_size({'width': 412, 'height': 915})
        await pg.click('.side-st >> nth=0')
        await pg.wait_for_selector('.steps')
        await b.close()

    assert not errors, errors
    z = zipfile.ZipFile(zp)
    t = z.read('kesimpulan.txt').decode('utf-8-sig')
    assert 'Rekomendasi saya sendiri.' in t and 'A.1 ' in t, t[:300]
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
