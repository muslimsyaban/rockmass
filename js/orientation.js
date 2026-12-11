// Orientation is stored only as dip direction / dip. Strike input uses the right-hand rule.

function num(v) {
  const s = String(v ?? '').trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
  return Number(s);
}

export function parseOrientation(format, a, b) {
  const az = num(a);
  const dip = num(b);
  const azName = format === 'strike' ? 'Strike' : 'Dip direction';
  if (Number.isNaN(az) || az > 360) return { ok: false, error: `${azName} harus angka 0–360` };
  if (Number.isNaN(dip) || dip > 90) return { ok: false, error: 'Dip harus angka 0–90' };
  const dipDir = ((format === 'strike' ? az + 90 : az) % 360);
  return { ok: true, dipDir, dip };
}

function pad(n) {
  const [i, d] = String((Math.round(n * 10) / 10) % 360).split('.');
  return i.padStart(3, '0') + (d ? `.${d}` : '');
}

export function formatOrientation(dipDir, dip, format) {
  const az = format === 'strike' ? (dipDir + 270) % 360 : dipDir;
  return `${pad(az)}/${Math.round(dip * 10) / 10}`;
}
