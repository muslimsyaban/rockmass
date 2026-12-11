# Rock Mass v2 Stage 1 (Station Analysis + Conclusion + Formula Excel) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** From v1 station data, compute RMR89, SMR (per set and wedge), Q, GSI + Hoek-Brown, kinematics, write an editable Temuan/Analisis/Potensi/Rekomendasi conclusion, show it on a Hasil page with full rating breakdown and sources, and export an Excel workbook whose ratings are live formulas.

**Architecture:** Pure ES modules per method (`rating.js` holds every table once; calc modules read it; `workbook.js` writes the same tables into Excel and formulas that look them up). `analysis.js` orchestrates per station. UI adds hash routes `#/st/<id>/hasil` and `#/metode`. Verification: node unit tests per method + a LibreOffice headless recalculation test that compares Excel formula results with the JS results on the practice dataset.

**Tech Stack:** existing v1 stack (vanilla JS PWA, IndexedDB, SheetJS, JSZip, node:test, Playwright). LibreOffice (`soffice`) for test-time recalculation only.

**Spec:** `docs/superpowers/specs/2026-12-11-rockmass-v2-analysis-design.md` (§8.1–8.6, §9, §10, §11 Hasil + Metode, §12 xlsx sheets + kesimpulan.txt, §13a, §14). Stage 1 = §8.10 step 1. Not in this plan: §8.7 scanline, §8.8 calculators, §8.9 Q-slope, 16:9 summary.

## Global Constraints

- Every table value and formula is checked against its original source while building; source + table number recorded in `rating.js` `source` fields. If a source differs from the spec, the source wins and the ledger gets a Ruling line.
- Every assumed value is flagged `assumed: true` with its value shown (SRF 2.5, φ 30°, lateral 20°, D from excavation, UCS from R class midpoint, RQD from Jv, literature UCS, Jw mapping, mi).
- Missing input → no number; result lists what is missing (Indonesian), e.g. "Kelompokkan set dulu", "Isi orientasi lereng".
- Calculations use applied sets only (`joint.set` non-empty). Bedding/sesar are evaluated as their own sets.
- Set summary per set: mode of each class field; tie → worse class.
- Edited conclusion text is never overwritten; if inputs changed after edit, show "Hitungan berubah. Perbarui teks?".
- JS results and Excel formula results must match within 1e-9 on the practice dataset.
- UI style = v1 (grouped list, cobalt accent, no AI-template styling, no "·"/"—" in UI copy). Foreign terms italic in conclusion display.
- Offline: new modules added to `sw.js` FILES and CACHE bumped.

## Review Focus

1. Station with sets applied but some class fields empty in every measurement of the critical set → RMR lists missing fields, never treats empty as rating 0. Test in Task 3.
2. Slope or set with dip direction near 0/360 (e.g. slope 355, set 005) → A = 10°, not 350°. Test in Task 4 and Task 6.
3. Only one set, or two near-parallel sets → no wedge produced from a degenerate intersection; Q Jn uses correct count. Test in Task 4 / Task 5.
4. User edits conclusion, then changes a joint → edited text kept, "Hitungan berubah" shown. Test in Task 9 E2E.
5. Old v1 sessions / practice ZIP without `analysis` params or `summary` → defaults applied, nothing crashes. Test in Task 9 E2E (opens practice ZIP).

---

### Task 1: Rating tables (single source) + practice fixture

**Files:**
- Create: `js/rating.js`, `tests/rating.test.mjs`, `tests/fixtures/make_dummy.mjs` (from /tmp/dummy/make.mjs, paths relative), `tests/fixtures/make_photos.py`, `tests/fixtures/Latihan_RockMass_dummy.zip`

**Interfaces:**
- Produces `rating.js` exports, each `{ key, title, source, rows }`:
  - range tables (`rows: [{ min, rating }]`, ascending `min`, value v gets the rating of the last row with `min <= v`): `RMR_UCS`, `RMR_RQD`, `SMR_F1` (on A°), `SMR_F2` (on βj°), `SMR_F3_PLANAR` (on βj−βs; boundary rule documented in source note), `SMR_F3_TOPPLE` (on βj+βs), `Q_CLASS` (label rows), `RMR_CLASS`, `SMR_CLASS` (label + stability + failures + support text from Romana).
  - id tables (`rows: [{ id, rating }]`): `RMR_SPACING`, `RMR_PERSISTENCE`, `RMR_APERTURE`, `RMR_ROUGHNESS`, `RMR_INFILLING`, `RMR_WEATHERING`, `RMR_WATER`, `Q_JW`, `HB_D` (by excavation id), `HB_MI` (by litho id), `STRENGTH_MID` (R0..R6 midpoint MPa, R6 → 250 flagged).
  - `ROMANA_SUPPORT`: `[{ min, max, measure }]` overlapping ranges.
  - `rate(table, value) -> { rating, row }` and `rateId(table, id) -> { rating, row } | null`.
- Values: spec §8.2–8.5 verbatim unless the source says otherwise.

- [ ] **Step 1: Failing tests** `tests/rating.test.mjs`: `rate(RMR_UCS, 12).rating === 2`, `rate(RMR_UCS, 0.5).rating === 0`, `rate(RMR_UCS, 300).rating === 15`; `rate(RMR_RQD, 74.9).rating === 13`; `rateId(RMR_SPACING,'S3').rating === 10`; condition id tables sum to 30 at best class; `rate(SMR_F1, 3).rating === 1`, `rate(SMR_F1, 35).rating === 0.15`; `rateId(Q_JW,'basah').rating === 0.66`; every table has non-empty `source`; every range table ascending.
- [ ] **Step 2:** `npm test` → FAIL (module missing).
- [ ] **Step 3:** Research sources (Bieniawski 1989; Romana 1985/1993; Barton et al. 1974 + NGI 2015; Hoek et al. 2002; Hoek 2007 mi table; Anbalagan et al. 1992), then implement. Move fixture generator into `tests/fixtures/`, regenerate zip, commit it.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat(v2): rating tables with sources, practice fixture`.

### Task 2: Set summary

**Files:** Modify `js/structure.js` (export `meanPole`, add `intersection`); Create `js/sets.js`, `tests/sets.test.mjs`

**Interfaces:**
- `structure.js`: `export function meanPole(vectors, ref)` (existing, now exported); `export function intersection(a: {dipDir,dip}, b: {dipDir,dip}) -> { trend, plunge } | null` (null when planes within 5° of parallel; lower hemisphere).
- `sets.js`: `setSummaries(station) -> SetSummary[]`, `SetSummary = { name, planeType, count, dipDir, dip, spacing, persistence, aperture, roughness, infilling, weathering, water, jr, ja, jointIds }`; field = mode over measurements with non-empty value, tie → worse class (worse = lower RMR rating / for jr lower Jr, ja higher Ja); `null` if all empty. Orientation = axial mean of measurements with orientation. Only joints with non-empty `set`; grouping key = `set` string.

- [ ] **Step 1: Failing tests:** two J1 measurements S3,S3 + one S4 → spacing 'S3'; S3,S4 tie → 'S4'; all spacing empty → null; mean of 005/80 and 185/80 is near-vertical (dip ≥ 89); `intersection({dipDir:30,dip:55},{dipDir:115,dip:58})` trend within 5° of the value computed independently in the test from cross product, plunge > 0; parallel planes → null; joints with empty set ignored.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS. **Step 5:** Commit `feat(v2): set summaries and plane intersection`.

### Task 3: RMR89 basic

**Files:** Create `js/rmr.js`, `tests/rmr.test.mjs`

**Interfaces:**
- Consumes `rating.js`, `SetSummary`.
- Produces `rmrBasic(station, critical: SetSummary) -> { ok: true, value, cls, rows: Row[] } | { ok: false, missing: string[] }`, `Row = { param, input, rating, table: key, source, assumed, note }`. UCS source order: `station.ucs.value` (lab/estimasi/literatur, literatur → assumed) else `STRENGTH_MID[strength]` assumed; RQD: `station.rqd` else `110 − 2.5·jv` clamped 0–100 assumed; spacing/condition from `critical`; water from station.
- `criticalForRmr(sums, smrResult|null) -> SetSummary` (lowest SMR set; if no SMR, lowest condition sum, flagged).

- [ ] **Step 1: Failing tests:** hand case: UCS 12, RQD 70, critical {S3,P3,A3,K3,I4,W2}, water lembab → rows ratings [2,13,10,2,4,3,2,5,10] total 51, cls 'III'; RQD empty + jv 7 → RQD 92.5 assumed rating 20; UCS empty + strength R2 → mid 15 assumed; critical missing persistence → `ok:false` with 'Persistensi set J1'; all ratings carry `source`.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat(v2): RMR89 basic with breakdown`.

### Task 4: SMR (Romana) per set and wedge

**Files:** Create `js/smr.js`, `tests/smr.test.mjs`

**Interfaces:**
- `smrAll(rmrb: number, station, sums: SetSummary[]) -> { items: SmrItem[], min: SmrItem|null, missing }`, `SmrItem = { name, mode: 'bidang'|'toppling'|'baji', aj, bj, A, F1, F2, F3, F4, value, cls, rows }`. For each set both planar and toppling are computed, worst kept per set; wedges from every pair with non-null intersection (trend/plunge used as αj/βj, planar formula). `angleDiff(a,b) -> 0..180`.

- [ ] **Step 1: Failing tests:** `angleDiff(355,5) === 10`; planar set 248/40 vs slope 250/55, mekanis, rmrb 51 → A 2 → F1 1, F2 0.85, C=−15 → F3 −60, F4 0 → 51 − 51 = 0 → cls 'V'; toppling set 342/77 vs slope 160/45 → A=|342−160−180|=2 → F1 1, F2 1, βj+βs=122 → F3 −25; one-set station → no wedge items; min picks lowest; slope missing → `missing: ['Orientasi lereng']`.
- [ ] **Step 2–4.** **Step 5:** Commit `feat(v2): SMR per set and wedge`.

### Task 5: Q and Hoek-Brown

**Files:** Create `js/q.js`, `js/hoekbrown.js`, `tests/q_hb.test.mjs`

**Interfaces:**
- `qValue(station, sums, randomCount: number, srf: number) -> { ok, value, cls, rows } | { ok:false, missing }`; Jn from `sums.filter(kekar-type).length` + random (bedding counts as a set); Jr/Ja from set with min Jr/Ja; RQD floor 10.
- `hoekBrown({ gsi, mi, D, sigci }) -> { mb, s, a }`; `hbDefaults(station) -> { mi, miAssumed, D, DAssumed, sigci }`.

- [ ] **Step 1: Failing tests:** Q: RQD 70, 3 sets + random → Jn 12, Jr/Ja F/B = 1.0/1.0 = 1 → Jw lembab 1, SRF 2.5 → Q = 70/12·1·1/2.5 = 2.333.., cls 'buruk'; RQD 5 → uses 10; Hoek-Brown GSI 50, mi 10, D 0: mb = 10·e^(−50/28) = 1.6767…, s = e^(−50/9) = 0.0038659…, a = 0.5 + (e^(−10/3) − e^(−20/3))/6 = 0.50573… (assert 1e-4); plus one published HB example (cite in test).
- [ ] **Step 2–4.** **Step 5:** Commit `feat(v2): Q and Hoek-Brown`.

### Task 6: Kinematics

**Files:** Create `js/kinematic.js`, `tests/kinematic.test.mjs`

**Interfaces:**
- `kinematics(station, sums, { phi = 30, lateral = 20 }) -> KinItem[]`, `KinItem = { kind: 'bidang'|'baji'|'toppling lentur'|'toppling langsung', sets: string[], potential: boolean, reason: string }` (reason in Indonesian with numbers). Criteria per spec §8.6; direct toppling per source researched (record in `rating.js` source note and ledger).

- [ ] **Step 1: Failing tests (practice cases):** ST-01 set 247/38 vs slope 250/55, φ30 → bidang potential true; same set dip 25 → false (below φ); ST-03 sets 032/55 + 115/58 vs slope 070/60 → baji true; ST-02 set 342/77 vs slope 160/45 → toppling lentur true (77 ≥ 90−45+30=75); slope 355 with set 008/40 → bidang true (wrap).
- [ ] **Step 2–4.** **Step 5:** Commit `feat(v2): kinematic analysis`.

### Task 7: Analysis orchestrator + conclusion

**Files:** Create `js/analysis.js`, `js/conclusion.js`, `tests/analysis.test.mjs`; Modify `js/model.js` (`analysisParams(station)` defaults)

**Interfaces:**
- `model.js`: `analysisParams(station) -> { phi:30, lateral:20, srf:2.5, mi:null, D:null, ...station.analysis }`.
- `analyzeStation(station) -> Result = { missing: string[], sets: SetSummary[], random: number, rmr, smr, q, gsi, hb, kin, critical, inputHash }`; `inputHash` = stable JSON hash of the inputs used.
- `buildConclusion(result, station) -> { temuan: string[], analisis: string[], potensi: string[], rekomendasi: string[] }` (numbered items A.1…, formal Indonesian, foreign terms listed in `ITALIC_TERMS` export for display).
- Station field `summary = { temuan, analisis, potensi, rekomendasi, edited: boolean, hash }`.

- [ ] **Step 1: Failing tests** on the practice fixture (load `sesi.json` from fixture zip, apply sets by `clusterSets`): ST-01 Potensi mentions "bidang" and set of 247/38; ST-02 mentions "toppling"; ST-03 mentions "baji"; Rekomendasi for SMR class V contains Romana re-excavation measure; station without sets → `missing` includes "Kelompokkan set dulu" and conclusion empty; `inputHash` changes when a joint dip changes and not when `note` of station changes.
- [ ] **Step 2–4.** **Step 5:** Commit `feat(v2): station analysis and conclusion`.

### Task 8: Formula workbook + LibreOffice cross-check

**Files:** Create `js/workbook.js`, `tests/workbook.test.mjs`, `tests/xlsx_crosscheck.py`; Modify `js/export.js` (append sheets; add `kesimpulan.txt`)

**Interfaces:**
- `addAnalysisSheets(wb, session, results: Map<stationId, Result>)` adds sheets `Tabel_Rating`, `RMR`, `SMR`, `Q`, `HoekBrown`, `Kinematik`, `Kesimpulan`. Input cells hold values; rating cells hold formulas (`LOOKUP`/`VLOOKUP`/`IF`/`EXP`) referencing `Tabel_Rating` named blocks; totals are formulas. Each sheet row also has a hidden-free column `hasil_aplikasi` (JS value) for audit.
- `export.js` `buildZip` calls it when `photoStore.results` given; writes `kesimpulan.txt` (all stations, numbered sections).

- [ ] **Step 1: Failing tests:** node: workbook from fixture has the 7 sheets; `RMR!` total cell `.f` is a formula string (not value); `Tabel_Rating` contains every `rating.js` table key with source. Python `tests/xlsx_crosscheck.py`: build workbook via node for fixture, `soffice --headless --convert-to xlsx` to recalc, read with openpyxl `data_only=True`, assert each formula result equals `hasil_aplikasi` within 1e-9; then change one rating in `Tabel_Rating` via openpyxl, recalc, assert total changes accordingly.
- [ ] **Step 2–4:** FAIL → implement → PASS (`npm test` and `python3 tests/xlsx_crosscheck.py` → "CROSSCHECK PASS").
- [ ] **Step 5:** Commit `feat(v2): formula workbook with LibreOffice cross-check`.

### Task 9: Hasil page, parameters, conclusion editing, Metode page

**Files:** Modify `js/app.js`, `css/app.css`, `sw.js`, `README.md`, `tests/e2e_offline.py`

**Interfaces:**
- Routes: `#/st/<id>/hasil` (button "Lihat hasil analisis" on station page), `#/metode` (from Pengaturan and from each breakdown).
- Hasil page groups: value cards (RMR, SMR min + set, Q, GSI) with class; Parameter analisis (φ, batas lateral, SRF, mi, D) editable, assumed values marked; Kinematik list; stereonet (existing) with potential sets highlighted; Rincian per method (expandable table Row[]: parameter, input, rating, sumber, asumsi); Kesimpulan editable textareas per section with "Buat ulang dari hitungan" and stale banner.
- Info: each block label on station/joint forms gets an "i" button opening the class definitions + source (from `tables.js`/`rating.js`).
- Export passes `results` to `buildZip`.

- [ ] **Step 1: E2E first** (extend `tests/e2e_offline.py`): open practice ZIP; ST-01 → Kelompokkan → Terapkan → Lihat hasil → RMR card shows a number and class; Kinematik shows "bidang" potential; edit Rekomendasi text, go back, change one joint dip, return → edited text kept and "Hitungan berubah" visible; Metode page lists Bieniawski 1989 and Romana 1985; export ZIP contains sheets RMR/SMR and `kesimpulan.txt`; station without sets shows "Kelompokkan set dulu".
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement; add new modules to `sw.js` FILES, bump CACHE `rockmass-v2.0`; README section "Analisis".
- [ ] **Step 4:** `npm test`, `python3 tests/xlsx_crosscheck.py`, `python3 tests/e2e_offline.py` → all PASS; screenshots of Hasil (phone + tablet) checked against v1 style.
- [ ] **Step 5:** Commit `feat(v2): Hasil page, conclusion editing, Metode page`.

### Task 10: Publish (after user OK)

- [ ] Push `master` to `origin main` (GitHub Pages updates the live app); verify `sw.js` CACHE served via WebFetch.
