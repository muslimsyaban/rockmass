// Live sensor reading: measure page (one tap = one joint) and the compass calibration in Pengaturan.
import { planeFromEuler, steadyMean, applyCal, calFrom } from './sensor.js';

const CAL_KEY = 'rockmass.cal';
const TOL = 1.5, WINDOW_MS = 1000;
let buf = [], evName = null, wake = null, onLive = null, gotData = false, iosHeading = false;

export function loadCal() { try { return JSON.parse(localStorage.getItem(CAL_KEY)) || null; } catch { return null; } }
export function saveCal(cal) { try { cal ? localStorage.setItem(CAL_KEY, JSON.stringify(cal)) : localStorage.removeItem(CAL_KEY); return true; } catch { return false; } }

function onOrient(e) {
  let alpha = e.alpha;
  // shortcut: iOS heading is reliable only while the phone is not near vertical; fine for most slope faces, test before relying on steep planes
  if (e.webkitCompassHeading != null) { alpha = 360 - e.webkitCompassHeading; iosHeading = true; }
  if (alpha == null || e.beta == null || e.gamma == null) return;
  gotData = true;
  const p = planeFromEuler(alpha, e.beta, e.gamma), now = performance.now();
  buf.push({ t: now, n: p.n });
  while (buf.length && now - buf[0].t > WINDOW_MS) buf.shift();
  onLive?.(steadyMean(buf.map((b) => b.n), TOL));
}

async function keepAwake() {
  try { wake = await navigator.wakeLock.request('screen'); return true; } catch { wake = null; return false; }
}
const reWake = () => { if (evName && !document.hidden) keepAwake(); };

// Starts listening. Must run from a tap (iOS asks permission). Returns a problem text or ''.
export async function startSensor(live, { awake = false } = {}) {
  onLive = live;
  if (evName) return '';
  if (typeof window.DeviceOrientationEvent?.requestPermission === 'function') {
    try { if (await DeviceOrientationEvent.requestPermission() === 'denied') return 'Izin sensor ditolak. Izinkan akses gerak dan orientasi di pengaturan browser.'; } catch { return 'Izin sensor gagal diminta.'; }
  }
  if (!('DeviceOrientationEvent' in window)) return 'Browser ini tidak bisa membaca sensor HP.';
  evName = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
  window.addEventListener(evName, onOrient);
  let msg = '';
  if (awake && !(await keepAwake())) msg = 'Layar tidak bisa dijaga tetap menyala di browser ini. Atur waktu layar mati di setelan HP.';
  document.addEventListener('visibilitychange', reWake);
  setTimeout(() => {
    if (evName && !gotData) onLive?.({ error: 'Sensor tidak terbaca. Pakai Chrome di HP, dan buka lewat https.' });
    else if (evName === 'deviceorientation' && !iosHeading) onLive?.({ error: 'Browser ini tidak memberi arah kompas. Dip benar, dip direction tidak. Pakai Chrome.' });
  }, 2000);
  return msg;
}

export function stopSensor() {
  if (evName) window.removeEventListener(evName, onOrient);
  document.removeEventListener('visibilitychange', reWake);
  wake?.release?.().catch(() => {});
  evName = null; wake = null; onLive = null; buf = []; gotData = false; iosHeading = false;
}

// Current steady reading, calibrated, rounded to whole degrees like a compass; null if the hand is moving.
export function takeReading() {
  const m = steadyMean(buf.map((b) => b.n), TOL);
  if (!m.ok) return null;
  const c = applyCal(m, loadCal());
  return { dipDir: Math.round(c.dipDir) % 360, dip: Math.round(c.dip) };
}

// Calibration: offset = manual compass reading minus the raw sensor reading of the same plane.
export function calibrate(manual) {
  const m = steadyMean(buf.map((b) => b.n), TOL);
  if (!m.ok) return null;
  const cal = calFrom(manual, m);
  return saveCal(cal) ? cal : null;
}

export function beep() {
  try { navigator.vibrate?.(60); } catch { /* no vibration motor */ }
  try {
    const ac = beep.ac ??= new AudioContext();
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.value = 880; g.gain.value = 0.15; o.connect(g); g.connect(ac.destination);
    o.start(); o.stop(ac.currentTime + 0.09);
  } catch { /* silent device */ }
}

export function ukurView(s, H) {
  H.setBar(`Ukur ${s.id}`, `#/st/${encodeURIComponent(s.id)}`, `‹ ${s.id}`);
  const cal = loadCal();
  return `<div class="ukur">
    <button class="ukur-pad" id="ukur-pad" type="button" aria-label="Rekam orientasi">
      <span class="ukur-lbl">${H.fmt() === 'strike' ? 'Strike / dip' : 'Dip direction / dip'}</span>
      <span class="ukur-val" id="ukur-val">---/--</span>
      <span class="ukur-st" id="ukur-st">Tap untuk mulai membaca sensor</span>
      <span class="ukur-hint">Tempel punggung HP ke bidang kekar, tahan diam, lalu tap di mana saja.</span>
    </button>
    <div class="ukur-foot"><div id="ukur-msg" class="ukur-msg" role="status"></div>
      <div id="ukur-last" class="ukur-last"></div>
      <p class="foot">${cal ? `Koreksi kalibrasi aktif: dip direction ${cal.dDir > 0 ? '+' : ''}${Math.round(cal.dDir * 10) / 10}°, dip ${cal.dDip > 0 ? '+' : ''}${Math.round(cal.dDip * 10) / 10}°.` : 'Belum ada kalibrasi. Bandingkan dengan kompas manual di Pengaturan.'} Jauhkan HP dari besi, alat berat, dan magnet.</p></div>
  </div>`;
}
