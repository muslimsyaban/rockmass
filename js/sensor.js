// Plane orientation from phone sensors. The phone's back lies on the plane, so the plane normal is the screen normal.
const R = Math.PI / 180;
const wrap = (a) => ((a % 360) + 360) % 360;

function fromNormal([x, y, z]) {
  const s = z < 0 ? -1 : 1; // pressed under an overhang: use the upward normal
  const u = [x * s, y * s, z * s], len = Math.hypot(...u);
  const dip = Math.acos(Math.min(1, u[2] / len)) / R;
  return { dipDir: wrap(Math.atan2(u[0], u[1]) / R), dip, n: u.map((c) => c / len) };
}

// W3C DeviceOrientation: R = Rz(alpha)·Rx(beta)·Ry(gamma); earth frame x east, y north, z up.
export function planeFromEuler(alpha, beta, gamma) {
  const [a, b, g] = [alpha * R, beta * R, gamma * R];
  return fromNormal([
    Math.cos(a) * Math.sin(g) + Math.sin(a) * Math.sin(b) * Math.cos(g),
    Math.sin(a) * Math.sin(g) - Math.cos(a) * Math.sin(b) * Math.cos(g),
    Math.cos(b) * Math.cos(g),
  ]);
}

// Mean of recent normals; not ok if any reading is more than tolDeg from the mean (hand still moving).
export function steadyMean(normals, tolDeg) {
  if (!normals.length) return { ok: false };
  const m = fromNormal([0, 1, 2].map((i) => normals.reduce((t, n) => t + n[i], 0)));
  const spread = Math.max(...normals.map((n) => Math.acos(Math.min(1, n[0] * m.n[0] + n[1] * m.n[1] + n[2] * m.n[2])) / R));
  return { ...m, spread, ok: spread <= tolDeg };
}

const signed = (d) => ((d + 540) % 360) - 180;
export const calFrom = (manual, sensor) => ({ dDir: signed(manual.dipDir - sensor.dipDir), dDip: manual.dip - sensor.dip });
export function applyCal({ dipDir, dip }, cal) {
  if (!cal) return { dipDir, dip };
  return { dipDir: wrap(dipDir + cal.dDir), dip: Math.min(90, Math.max(0, dip + cal.dDip)) };
}
