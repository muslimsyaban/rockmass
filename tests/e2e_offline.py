"""E2E: install once online, then a full field session offline through export.
Run: python3 tests/e2e_offline.py  (needs playwright + chromium, Pillow)"""
import asyncio, io, os, subprocess, sys, tempfile, time, zipfile
from PIL import Image
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8799
URL = f'http://localhost:{PORT}/'


def big_photo(path):
    im = Image.new('RGB', (4000, 3000))
    px = im.load()
    for y in range(0, 3000, 3):  # noisy texture so JPEG is realistically large
        for x in range(0, 4000, 3):
            px[x, y] = ((x * 7 + y * 13) % 256, (x * y) % 256, (x + y * 3) % 256)
    im.save(path, quality=95)
    return os.path.getsize(path)


async def run():
    tmp = tempfile.mkdtemp()
    photo = os.path.join(tmp, 'singkapan.jpg')
    print('test photo bytes', big_photo(photo))
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 1280, 'height': 800}, accept_downloads=True)
        pg = await ctx.new_page()
        errors = []
        pg.on('pageerror', lambda e: errors.append(str(e)))
        accept_all = lambda d: asyncio.ensure_future(d.accept())
        pg.on('dialog', accept_all)

        await pg.goto(URL)
        ready = await pg.evaluate("""() => Promise.race([
            navigator.serviceWorker.ready.then(() => true),
            new Promise(r => setTimeout(() => r(false), 5000))])""")
        assert ready, 'service worker not ready'
        await pg.wait_for_timeout(500)

        await ctx.set_offline(True)
        await pg.reload()
        await pg.wait_for_selector('text=ROCK MASS')

        # menu -> Input data, then settings: strike/dip
        await pg.click('text=Input data')
        await pg.click('text=Pengaturan')
        await pg.select_option('[data-act-change=orientFormat]', 'strike')
        await pg.click('#back')

        await pg.click('text=Tambah stasiun')
        # station page: joints and the measure button on top, the rest behind tiles
        await pg.wait_for_selector('text=Ukur pakai sensor HP')
        assert await pg.locator('.st-tile').count() == 9
        await pg.click('.st-tile:has-text("Lokasi")')
        await pg.click('.seg button:has-text("Utara")')
        await pg.fill('[data-field=id]', 'HW/P6'); await pg.press('[data-field=id]', 'Tab')
        await pg.wait_for_selector('text=ID tidak boleh berisi')
        assert await pg.input_value('[data-field=id]') == 'ST-01'
        # half-filled orientation is flagged, out-of-range number is not stored
        await pg.click('a:has-text("Selesai")')
        await pg.click('.st-tile:has-text("Lereng")')
        await pg.fill('[data-orient=st][data-part=a]', '160'); await pg.press('[data-orient=st][data-part=a]', 'Tab')
        await pg.wait_for_selector('text=Isi azimuth dan dip')
        await pg.click('a:has-text("Selesai")')
        await pg.click('.st-tile:has-text("RQD")')
        await pg.fill('[data-field=rqd]', '150'); await pg.press('[data-field=rqd]', 'Tab')
        assert await pg.input_value('[data-field=rqd]') == ''
        await pg.click('a:has-text("Selesai")')
        await pg.click('.st-tile:has-text("Lokasi")')
        await pg.click('text=Ambil GPS')
        await pg.wait_for_selector('text=GPS tidak tersedia, isi manual', timeout=20000)
        await pg.fill('[data-field=lat]', '0.85'); await pg.press('[data-field=lat]', 'Tab')
        await pg.click('a:has-text("Selesai")')
        await pg.click('.st-tile:has-text("Lereng")')
        await pg.fill('[data-orient=st][data-part=a]', '160'); await pg.fill('[data-orient=st][data-part=b]', '55')
        await pg.press('[data-orient=st][data-part=b]', 'Tab')
        await pg.click('a:has-text("Selesai")')
        assert 'Belum diisi' not in await pg.inner_text('.st-tile:has-text("Lereng")')

        await pg.click('text=Tambah kekar')
        await pg.fill('[data-orient=j][data-part=a]', '155'); await pg.fill('[data-orient=j][data-part=b]', '62')
        await pg.press('[data-orient=j][data-part=b]', 'Tab')
        await pg.wait_for_selector('text=Dip direction 245/62')
        await pg.click('.seg button:has-text("0.2-0.6 m")')
        await pg.click('text=Salin ke kekar baru')
        await pg.fill('[data-orient=j][data-part=a]', '40'); await pg.fill('[data-orient=j][data-part=b]', '78')
        await pg.press('[data-orient=j][data-part=b]', 'Tab')
        await pg.click('a:has-text("Selesai")')

        # bad orientation is rejected, not stored
        await pg.click('text=Tambah kekar')
        await pg.fill('[data-orient=j][data-part=a]', '400'); await pg.fill('[data-orient=j][data-part=b]', '30')
        await pg.press('[data-orient=j][data-part=b]', 'Tab')
        await pg.wait_for_selector('text=Strike harus angka 0–360')
        await pg.click('text=Hapus kekar')

        # photo + one line for J1
        await pg.click('.st-tile:has-text("Foto")')
        await pg.set_input_files('label:has-text("Pilih dari galeri") input', photo)
        await pg.wait_for_selector('.photo-canvas', timeout=20000)
        await pg.wait_for_timeout(500)
        await pg.select_option('.tools select', index=1)
        box = await pg.locator('#stage').bounding_box()
        await pg.mouse.move(box['x'] + box['width'] * 0.3, box['y'] + box['height'] * 0.3)
        await pg.mouse.down()
        for i in range(1, 11):
            await pg.mouse.move(box['x'] + box['width'] * (0.3 + 0.04 * i), box['y'] + box['height'] * (0.3 + 0.03 * i))
        await pg.mouse.up()
        await pg.click('a:has-text("Selesai")')
        await pg.wait_for_selector('.st-tile:has-text("1 foto")')

        # tab killed mid-session while still typing: data comes back
        await pg.wait_for_timeout(600)
        await pg.click('.st-tile:has-text("Catatan")')
        await pg.fill('textarea[data-field=note]', 'retakan baru di crest')
        await pg.evaluate("""() => { Object.defineProperty(document, 'hidden', {value: true, configurable: true});
            document.dispatchEvent(new Event('visibilitychange')); }""")
        await pg.wait_for_timeout(150)
        await pg.reload()
        assert await pg.input_value('textarea[data-field=note]') == 'retakan baru di crest'
        await pg.click('#back')
        await pg.wait_for_selector('.st-tile:has-text("1 foto")')
        await pg.click('#back')
        await pg.wait_for_selector('text=Data sesi sebelumnya dimuat, 1 stasiun')
        row = await pg.inner_text('.list a')
        assert '2 kekar, 1 foto' in row, row

        # switch to dip dir: same data, converted display
        await pg.click('text=Pengaturan')
        await pg.select_option('[data-act-change=orientFormat]', 'dipdir')
        await pg.click('#back')
        await pg.click('.list a >> nth=0')
        await pg.wait_for_selector('td:has-text("245/62")')
        await pg.click('.st-tile:has-text("Roset")')
        await pg.wait_for_selector('.charts svg')
        # rose + stereonet shown; 2 joints are too few for a set
        assert await pg.locator('.charts svg').count() == 2
        assert await pg.locator('[data-pole]').count() == 2
        await pg.click('text=Kelompokkan set otomatis')
        await pg.wait_for_selector('text=Belum ada kelompok yang jelas')
        await pg.click('#back')
        await pg.click('#back')

        async with pg.expect_download() as dl:
            await pg.click('text=Ekspor ZIP')
        d = await dl.value
        zpath = os.path.join(tmp, d.suggested_filename)
        await d.save_as(zpath)
        await pg.wait_for_selector('text=Sudah diekspor')

        # I-3: exported session still asks before wiping; dismiss keeps data
        dialogs = []
        pg.remove_listener('dialog', accept_all)
        async def dismiss(dg):
            dialogs.append(dg.message); await dg.dismiss()
        dismiss_h = lambda dg: asyncio.ensure_future(dismiss(dg))
        pg.on('dialog', dismiss_h)
        await pg.click('text=Sesi baru')
        await pg.wait_for_timeout(300)
        assert dialogs, 'no confirm before wiping exported session'
        assert await pg.locator('.list a').count() == 1

        # I-6: a photo whose blob is gone must not block export
        await pg.evaluate("""() => new Promise((res) => { const r = indexedDB.open('rockmass');
            r.onsuccess = () => { const t = r.result.transaction('photos', 'readwrite'); t.objectStore('photos').clear(); t.oncomplete = res; }; })""")
        async with pg.expect_download() as dl2:
            await pg.click('text=Ekspor ZIP')
        await dl2.value

        # open the first export again, as on a laptop: session and photo come back
        pg.remove_listener('dialog', dismiss_h)
        pg.on('dialog', accept_all)
        await pg.set_input_files('label:has-text("Buka ZIP") input', zpath)
        await pg.wait_for_selector('text=ZIP dibuka, 1 stasiun')
        assert '2 kekar, 1 foto' in await pg.inner_text('.list a')
        await pg.click('.list a >> nth=0')
        await pg.click('.st-tile:has-text("Foto")')
        await pg.wait_for_function("() => { const i = document.querySelector('.thumbs img'); return i && i.naturalWidth > 0; }")
        await b.close()

    assert not errors, errors
    z = zipfile.ZipFile(zpath)
    open('/tmp/struktur.png', 'wb').write(z.read('grafik/ST-01_struktur.png')) if 'grafik/ST-01_struktur.png' in z.namelist() else None
    names = z.namelist()
    print(d.suggested_filename, names)
    assert d.suggested_filename.startswith('RockMass_') and d.suggested_filename.endswith('_Utara.zip')
    for f in ['data.xlsx', 'sesi.json', 'csv/Kekar.csv', 'grafik/ST-01_struktur.png']:
        assert f in names, f
    fotos = [n for n in names if n.startswith('foto/') and n.endswith('.jpg') and not n.endswith('_garis.jpg')]
    garis = [n for n in names if n.endswith('_garis.jpg')]
    assert len(fotos) == 1 and len(garis) == 1, names
    size = z.getinfo(fotos[0]).file_size
    w, h = Image.open(io.BytesIO(z.read(fotos[0]))).size
    print('stored photo', w, h, size)
    assert max(w, h) <= 2560 and size <= 3 * 1024 * 1024
    csv = z.read('csv/Kekar.csv').decode('utf-8-sig').splitlines()
    assert len(csv) == 3, csv
    hdr = csv[0].split(',')
    assert csv[1].split(',')[hdr.index('dip_dir')] == '245', csv
    print('E2E PASS')


if __name__ == '__main__':
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=ROOT,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    try:
        asyncio.run(run())
    finally:
        srv.terminate()
