"""E2E for measuring joints with the phone sensors (simulated deviceorientationabsolute events).
Run: python3 tests/e2e_sensor.py"""
import asyncio, os, subprocess, sys, tempfile, time
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8798
URL = f'http://localhost:{PORT}/'
SHOTS = os.environ.get('SHOTS', tempfile.gettempdir())
FEED = """([a, b, g, n]) => new Promise((done) => { let i = 0; const t = setInterval(() => {
  const e = new Event('deviceorientationabsolute'); Object.assign(e, { alpha: a, beta: b + (i % 2) * 0.2, gamma: g, absolute: true });
  window.dispatchEvent(e); if (++i >= n) { clearInterval(t); done(); } }, 40); })"""
SHAKE = """() => new Promise((done) => { let i = 0; const t = setInterval(() => {
  const e = new Event('deviceorientationabsolute'); Object.assign(e, { alpha: 0, beta: 20 + (i % 2) * 15, gamma: 0, absolute: true });
  window.dispatchEvent(e); if (++i >= 10) { clearInterval(t); done(); } }, 40); })"""


async def run():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 412, 'height': 915}, has_touch=True)
        await ctx.grant_permissions(['accelerometer', 'gyroscope', 'magnetometer'])
        pg = await ctx.new_page()
        errors = []
        pg.on('pageerror', lambda e: errors.append(str(e)))
        await pg.goto(URL)
        await pg.click('.l-tile:has-text("Input data")')
        await pg.click('text=Tambah stasiun')
        await pg.click('text=Ukur pakai sensor HP')
        await pg.wait_for_selector('#ukur-pad')
        await pg.click('#ukur-pad')  # first tap starts the sensor where the browser asks permission

        # still phone: top edge up 30°, top pointing north -> plane 180/30
        await pg.evaluate(FEED, [0, 30, 0, 30])
        assert (await pg.inner_text('#ukur-val')).startswith('180/30'), await pg.inner_text('#ukur-val')
        assert 'Diam' in await pg.inner_text('#ukur-st')
        await pg.screenshot(path=os.path.join(SHOTS, 'ukur.png'))
        await pg.click('#ukur-pad')
        assert 'K1 tersimpan' in await pg.inner_text('#ukur-msg')

        # shaking hand: tap refused
        await pg.evaluate(SHAKE)
        await pg.click('#ukur-pad')
        assert 'Tahan HP diam' in await pg.inner_text('#ukur-msg')

        # second plane, then undo it
        await pg.evaluate(FEED, [90, 45, 0, 30])
        await pg.click('#ukur-pad')
        assert 'K2 tersimpan' in await pg.inner_text('#ukur-msg')
        await pg.click('[data-act=ukurUndo] >> nth=0')
        assert await pg.locator('.ukur-last > div').count() == 1

        # back on the station page: K1 listed with 180/30
        await pg.click('#back')
        row = await pg.inner_text('table tr.go >> nth=0')
        assert 'K1' in row and '180/30' in row, row
        assert await pg.locator('table tr.go').count() == 1

        # calibration: manual compass says 185/32 for the same plane -> later readings shift +5, +2
        await pg.goto(URL + '#/set')
        await pg.click('[data-act=calStart]')
        await pg.evaluate(FEED, [0, 30, 0, 30])
        assert (await pg.inner_text('#cal-live')).startswith('180/30')
        await pg.fill('#cal-a', '185'); await pg.fill('#cal-b', '32')
        await pg.click('[data-act=calSave]')
        await pg.wait_for_selector('text=Koreksi aktif')
        await pg.go_back()  # station page
        await pg.click('text=Ukur pakai sensor HP')
        await pg.click('#ukur-pad')
        await pg.evaluate(FEED, [0, 30, 0, 30])
        assert (await pg.inner_text('#ukur-val')).startswith('185/32'), await pg.inner_text('#ukur-val')
        await b.close()
    assert not errors, errors
    print('E2E SENSOR PASS')


if __name__ == '__main__':
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    try:
        asyncio.run(run())
    finally:
        srv.terminate()
