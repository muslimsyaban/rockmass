# Rock Mass Field App (v1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Offline installable web app for a geotech foreman: capture slope + discontinuity data on an Android tablet, draw joint lines on outcrop photos, export ZIP (xlsx + photos + json).

**Architecture:** Static vanilla-JS PWA, no framework, no build step. Pure logic in small ES modules tested with `node --test`; thin DOM/IndexedDB layer on top; service worker caches everything for offline. One end-to-end Playwright test runs a full session offline through export.

**Tech Stack:** HTML/CSS/ES modules, IndexedDB, Canvas 2D, SheetJS (xlsx, vendored), JSZip (vendored), Node 22 `node:test`, Python Playwright for E2E.

**Spec:** `docs/superpowers/specs/2026-12-11-rockmass-field-app-design.md`

## Global Constraints

- UI language Indonesian; technical terms kept as-is (*dip*, *bedding*, *infilling*). Short technical messages ("Tersimpan", "Belum diekspor", "GPS ±8 m"), no filler, no emoji.
- Look per spec §12b: paper-light background, thin table rules, one dark-green accent + red for warnings, system font, monospace numbers, no gradients/soft-shadow rounded cards/glass, no Inter/Poppins. Touch targets ≥ 48 px, high contrast.
- Works fully offline after first load (spec §12a). All libraries vendored under `vendor/`; no CDN at runtime.
- Orientation stored internally ONLY as `{dipDir: 0–359.x, dip: 0–90}`. Display/input format is a setting: `dipdir` (245/62) or `strike` (strike/dip, right-hand rule). Export always includes dipDir/dip.
- UCS source is one of `estimasi | literatur | lab`; precedence lab > estimasi(user-entered) > literatur(auto). Literature values labelled "asumsi".
- Session data survives tab kill (autosave on every change); deleted only via "Sesi baru", which warns if not exported.
- Photos compressed to longest edge ≤ 2560 px, JPEG quality 0.85 (target ≤ ~3 MB).
- Line coordinates stored normalized (0–1) relative to photo width/height.
- Export file name `RockMass_<YYYY-MM-DD>_<pit>.zip`, contents `data.xlsx` (sheets Stasiun, Kekar, Foto, Info), `sesi.json`, `foto/<id>.jpg`, `foto/<id>_garis.jpg`; plus CSV per sheet in `csv/`.

## Review Focus

1. Orientation edge values (strike 0/360, dipDir 360 entered, dip 0 or 90, non-numeric, out of range) → normalized or rejected with a clear message, never silently wrong. Test in Task 1.
2. Switching the orientation format mid-session → stored values unchanged, table re-displays converted. Test in Task 1 (round-trip) + Task 6 E2E check.
3. GPS denied/unavailable/offline-timeout → manual entry still possible, form never blocks. Test in Task 6.
4. Export with a station that has zero joints / zero photos, and block names with `/ : ' &` → valid xlsx, safe file name. Test in Task 3.
5. Large camera photo (12+ MP) → compressed before storing; tablet does not run out of memory. Test in Task 4.

---

### Task 1: Scaffold + orientation module

**Files:**
- Create: `package.json` (`"type":"module"`, script `"test": "node --test tests/"`), `.gitignore`, `js/orientation.js`, `tests/orientation.test.mjs`

**Interfaces:**
- Produces: `parseOrientation(format: 'dipdir'|'strike', a: string|number, b: string|number) -> {ok: true, dipDir: number, dip: number} | {ok: false, error: string}`; `formatOrientation(dipDir: number, dip: number, format) -> string` (`"245/62"` or `"155/62"`, zero-padded to 3 digits for azimuth: `"045/30"`).

- [ ] **Step 1: Write failing tests** — `tests/orientation.test.mjs`:
  - `parseOrientation('dipdir','245','62')` → `{ok:true,dipDir:245,dip:62}`
  - `parseOrientation('strike','155','62')` → dipDir 245 (RHR: dipDir = strike+90 mod 360)
  - `parseOrientation('strike','300','40')` → dipDir 30
  - `parseOrientation('dipdir','360','10')` → dipDir 0
  - `parseOrientation('dipdir','361','10')`, `('dipdir','245','91')`, `('dipdir','abc','10')`, `('dipdir','','10')` → `ok:false` with Indonesian error string
  - dip `0` and `90` accepted
  - round-trip: for dipDir in [0,45,90,179,245,359], `parseOrientation('strike', formatOrientation(d,50,'strike').split('/')[0], 50).dipDir === d`
  - `formatOrientation(45,30,'dipdir') === '045/30'`
- [ ] **Step 2:** `npm test` → FAIL (module missing); test script is `node --test "tests/*.test.mjs"`.
- [ ] **Step 3:** Implement `js/orientation.js`. Accept comma decimals (`"62,5"`).
- [ ] **Step 4:** `npm test` → all PASS.
- [ ] **Step 5:** `git add -A && git commit -m "feat: orientation parse/format with RHR strike"`

### Task 2: Reference tables + data model

**Files:**
- Create: `js/tables.js`, `js/model.js`, `tests/model.test.mjs`

**Interfaces:**
- Produces from `tables.js` (each an array of `{id, label, ...}`, plus `SOURCES` array of citation strings):
  `WEATHERING` (W1–W6, ISRM), `STRENGTH` (R0–R6 with `{min,max}` MPa: R0 0.25–1, R1 1–5, R2 5–25, R3 25–50, R4 50–100, R5 100–250, R6 >250), `SPACING`, `PERSISTENCE`, `APERTURE`, `ROUGHNESS`, `INFILLING`, `WATER` (kering/lembab/basah/menetes/mengalir), `EXCAVATION` (alami, presplitting, smooth blasting, peledakan normal, peledakan kurang baik, gali mekanis — Romana F4), `SLOPE_TYPE` (highwall/lowwall/sidewall/disposal/lainnya), `PLANE_TYPE` (kekar/bedding/sesar/lainnya), `JR`, `JA` (Barton/NGI), `GSI_STRUCTURE`, `GSI_SURFACE`, `GSI_HETERO` (Marinos & Hoek rock groups A–H), `LITHO_UCS` (`{litho, ucsMPa, source}` — values MUST come from cited literature found via web search; never invented; if no source found, omit the lithology).
  Class boundaries follow Bieniawski 1989 / ISRM; cite in `SOURCES`.
- Produces from `model.js`:
  `newSession() -> Session` (`{id, createdAt, exported: false, stations: []}`)
  `addStation(session, {pit}) -> Station` (id `ST-01`, `ST-02`… editable; fields per spec §8, unset = `null`; `ucs: {value, source}`)
  `addJoint(station, copyFromId?) -> Joint` (set labels J1, J2… ; copy copies all fields except `id` and orientation)
  `setUcs(station, value, source)` applies precedence rule; `autoLiteratureUcs(station)` fills only when no user value.
  `removeStation`, `removeJoint` (also removes lines referencing the joint).

- [ ] **Step 1: Failing tests:** station ids increment `ST-01, ST-02`; joint set label auto `J1, J2`; `addJoint(st, 'J1')` copies spacing/infilling but not orientation; `autoLiteratureUcs` does not overwrite a `lab` or `estimasi` value; `removeJoint` drops photo lines with that `jointId`; every option list has unique ids; `STRENGTH` ranges match the values above.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement. Research literature UCS (sandstone, siltstone, mudstone/claystone, shale, coal, carbonaceous mudstone) with sources first.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: reference tables and session model`.

### Task 3: Export (rows, xlsx, csv, zip)

**Files:**
- Create: `vendor/xlsx.full.min.js` (SheetJS from npm `xlsx` dist), `vendor/jszip.min.js`, `js/export.js`, `tests/export.test.mjs`

**Interfaces:**
- Consumes: Session/Station/Joint (Task 2), `formatOrientation` (Task 1).
- Produces: `buildRows(session, settings) -> {Stasiun: object[], Kekar: object[], Foto: object[], Info: object[]}` (Kekar rows carry `stasiun_id`, `dip_dir`, `dip`, and `orientasi_input` in the user's format); `exportFileName(session) -> string`; `async buildZip(session, settings, photoStore: {get(id)->Blob, getAnnotated(id)->Blob}) -> Blob`.

- [ ] **Step 1: Failing tests:** rows for 2 stations × 2 joints → 4 Kekar rows with correct `stasiun_id`; station with zero joints → still one Stasiun row, zero Kekar rows; `exportFileName` with pit `Utara` and date 2026-12-11 → `RockMass_2026-12-11_Utara.zip`; block name `B/2: 'x'&y` never breaks file name (only letters, digits, `_ - .`); zip built in node (load vendor libs) contains `data.xlsx`, `sesi.json`, `csv/Kekar.csv`, and reading `data.xlsx` back gives sheets `Stasiun, Kekar, Foto, Info`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: zip export with xlsx, csv, json`.

### Task 4: Photo + joint lines

**Files:**
- Create: `js/photo.js`, `tests/photo.test.mjs`

**Interfaces:**
- Produces (pure): `toNorm(px, py, w, h) -> {x, y}`; `hitTest(lines, nx, ny, tolNorm) -> lineId|null` (distance point→polyline segment); `setColor(setLabel) -> css color` (fixed palette, J1 red, J2 blue, J3 green-dark, J4 orange, bedding black, sesar purple — readable on rock photos).
- Produces (DOM): `async compressImage(file) -> Blob` (longest edge ≤ 2560, JPEG 0.85); `renderAnnotated(imgBitmap, lines, station) -> Promise<Blob>` (draws lines + set label at end); `mountEditor(container, photo, station, onChange)` (pinch zoom/pan, draw polyline with finger for selected joint, tap line → show joint summary, delete line).
- Photo record: `{id, stationId, blobKey, lines: [{id, jointId, points: [{x,y}]}]}`.

- [ ] **Step 1: Failing tests:** `toNorm(500,250,1000,500)` → `{x:.5,y:.5}`; `hitTest` returns the line when point is within tol of a middle segment, `null` when far; overlapping lines → nearest wins.
- [ ] **Step 2:** FAIL. **Step 3:** Implement pure functions, then DOM parts.
- [ ] **Step 4:** PASS. Manual check in Playwright (Task 7) covers DOM.
- [ ] **Step 5:** Commit `feat: photo annotation with joint-linked lines`.

### Task 5: Storage + session lifecycle

**Files:**
- Create: `js/store.js`

**Interfaces:**
- Produces: `async loadSession() -> Session|null`; `async saveSession(session)` (debounced 300 ms from UI; called on every change); `async putPhoto(blob) -> key`; `async getPhoto(key) -> Blob`; `async clearAll()`; `async requestPersist()` (calls `navigator.storage.persist()`, ignore failure).
- Lifecycle rule: app start → `loadSession()`; if found, resume silently with banner "Sesi dilanjutkan · <n> stasiun". "Sesi baru" → if `!session.exported` show confirm "Belum diekspor. Hapus data?" → `clearAll()`. Successful export sets `exported = true`; any later edit sets it back to `false`.

- [ ] **Step 1:** Implement (IndexedDB, one DB `rockmass`, stores `session`, `photos`). Verified by E2E in Task 7 (reload mid-session restores data).
- [ ] **Step 2:** Commit `feat: autosave session and photos to IndexedDB`.

### Task 6: Screens and style

**Files:**
- Create: `index.html`, `css/app.css`, `js/app.js`

**Interfaces:**
- Consumes: everything above.
- Screens (single page, hash routes): `#/` session list of stations + [Stasiun baru] [Ekspor] [Sesi baru] [Pengaturan]; `#/st/<id>` station form (top: location, GPS button showing ±accuracy, manual lat/lon fields; slope block; strength/UCS with source; GSI tap grid; then joints table as in spec sketch with [+ Kekar] [Salin Jx]); `#/st/<id>/j/<jid>` joint form (all option lists as tap buttons, orientation two numeric fields labelled by current format); `#/st/<id>/foto/<pid>` photo editor; `#/set` settings (orientation format select; source list `SOURCES`).
- GPS: `getCurrentPosition` with 15 s timeout; on error show "GPS tidak tersedia, isi manual" and keep form usable.

- [ ] **Step 1:** Build screens; style to Global Constraints look rules. No emoji, no gradients.
- [ ] **Step 2:** Serve locally `python3 -m http.server 8000`, open in Playwright at 1280×800 and 800×1280, screenshot each screen, check against spec §12b list; fix.
- [ ] **Step 3:** Commit `feat: field input screens`.

### Task 7: Offline PWA + end-to-end test

**Files:**
- Create: `manifest.webmanifest`, `sw.js`, `icons/icon-192.png`, `icons/icon-512.png` (plain geologic-compass mark, green on paper; no gradient), `tests/e2e_offline.py`, `README.md` (Indonesian: cara pasang ke tablet, cara ekspor)

**Interfaces:**
- `sw.js`: precache list of every app file + vendor libs, versioned cache name `rockmass-v1`; cache-first; new version activates on next open, never blocks use.

- [ ] **Step 1: Write E2E test** `tests/e2e_offline.py` (Playwright Chromium, serve on localhost): load once online, wait for SW ready, `context.set_offline(True)`, reload → app loads; create station, set orientation format `strike`, add 2 joints (one via Salin J1), attach a large test photo (generate 4000×3000 JPEG in test), draw one line for J1, reload page mid-way → data still there; GPS permission denied → manual entry works; switch format to `dipdir` → table shows converted values; export → downloaded zip has expected files, photo ≤ 3 MB, `Kekar` sheet has 2 rows with `dip_dir`.
- [ ] **Step 2:** Run `python3 tests/e2e_offline.py` → FAIL before SW/manifest exist.
- [ ] **Step 3:** Implement manifest, SW, icons.
- [ ] **Step 4:** Run E2E → PASS; `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: offline PWA with e2e test`.

### Task 8 (when user has GitHub account): Deploy

- [ ] User creates GitHub account and connects it; push repo, enable GitHub Pages, open URL on tablet, "Tambahkan ke layar utama", test in airplane mode.
