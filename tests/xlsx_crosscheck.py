"""Recalculate the formula workbook in LibreOffice and compare every formula column with the app's value.
Run: python3 tests/xlsx_crosscheck.py"""
import os, shutil, subprocess, sys, tempfile
from openpyxl import load_workbook

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
tmp = tempfile.mkdtemp()


def build(path):
    subprocess.run(['node', os.path.join(ROOT, 'tests/fixtures/build_workbook.mjs'), path], check=True)


def recalc(path):
    out = os.path.join(tmp, 'recalc')
    os.makedirs(out, exist_ok=True)
    subprocess.run(['soffice', '--headless', '--calc', '--convert-to', 'xlsx', '--outdir', out, path],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=180)
    return load_workbook(os.path.join(out, os.path.basename(path)), data_only=True)


def pairs(ws):
    head = [c.value for c in ws[1]]
    for i, h in enumerate(head):
        if h and f'{h}_aplikasi' in head:
            yield h, i, head.index(f'{h}_aplikasi')


def compare(wb):
    n = 0
    for name in ['RMR', 'SMR', 'Q', 'HoekBrown', 'Kinematik']:
        ws = wb[name]
        for h, i, j in pairs(ws):
            for row in ws.iter_rows(min_row=2, values_only=True):
                a, b = row[i], row[j]
                if b is None:
                    continue
                if isinstance(b, (int, float)) and not isinstance(b, bool):
                    assert a is not None and abs(a - b) < 1e-9, f'{name}.{h}: excel {a} vs app {b}'
                else:
                    assert a == b, f'{name}.{h}: excel {a!r} vs app {b!r}'
                n += 1
    return n


src = os.path.join(tmp, 'analisis.xlsx')
build(src)
wb = recalc(src)
n = compare(wb)
assert n > 30, f'only {n} values compared'
head0 = [c.value for c in wb['RMR'][1]]
rmr_before = [r[head0.index('RMR')] for r in wb['RMR'].iter_rows(min_row=2, values_only=True)]

# Change one weight in Tabel_Rating (RMR groundwater "lembab" 10 -> 12) and check the RMR total follows.
wf = load_workbook(src)
t = wf['Tabel_Rating']
for row in t.iter_rows(min_row=2):
    if row[0].value == 'RMR_WATER' and row[1].value == 'lembab':
        row[2].value = 12
edited = os.path.join(tmp, 'edited', 'analisis.xlsx')
os.makedirs(os.path.dirname(edited))
wf.save(edited)
wb2 = recalc(edited)
head = [c.value for c in wb2['RMR'][1]]
rows = list(wb2['RMR'].iter_rows(min_row=2, values_only=True))
changed = 0
for before, row in zip(rmr_before, rows):
    if row[head.index('air')] == 'lembab' and before is not None:
        assert row[head.index('RMR')] == before + 2, (before, row[head.index('RMR')])
        changed += 1
assert changed > 0, 'no station with groundwater "lembab" to test the weight change'
shutil.rmtree(tmp)
print(f'CROSSCHECK PASS ({n} values)')
