// Joint orientation statistics: poles, set picking, strike rose, equal-area projection.
const R = Math.PI / 180;

// Lower-hemisphere pole as unit vector [east, north, up].
export function toPole(dipDir, dip) {
  const tr = (dipDir + 180) * R, pl = (90 - dip) * R;
  return [Math.cos(pl) * Math.sin(tr), Math.cos(pl) * Math.cos(tr), -Math.sin(pl)];
}

export function fromPole(v) {
  const [x, y, z] = v[2] > 0 ? v.map((c) => -c) : v;
  const pl = Math.asin(Math.min(1, -z)) / R;
  const tr = (Math.atan2(x, y) / R + 360) % 360;
  return { dipDir: (tr + 180) % 360, dip: 90 - pl };
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Axial mean: flip each pole to the side of the reference before summing.
export function meanPole(vs, ref) {
  const s = [0, 0, 0];
  for (const v of vs) { const k = dot(v, ref) < 0 ? -1 : 1; s[0] += k * v[0]; s[1] += k * v[1]; s[2] += k * v[2]; }
  const n = Math.hypot(...s);
  return s.map((c) => c / n);
}

const usable = (j) => (j.planeType ?? 'kekar') === 'kekar' && j.dipDir != null && j.dip != null;

// Picks sets the way they are picked by eye on a stereonet: densest window first, then the rest.
export function clusterSets(joints, { cone = 20, min = 3 } = {}) {
  const pts = joints.filter(usable).map((j) => ({ id: j.id, v: toPole(j.dipDir, j.dip) }));
  const cos = Math.cos(cone * R);
  const near = (c, list) => list.filter((p) => Math.abs(dot(p.v, c)) >= cos);
  let left = pts;
  const sets = [];
  while (left.length >= min) {
    let best = null;
    for (const p of left) { const m = near(p.v, left); if (!best || m.length > best.length) best = m; }
    if (best.length < min) break;
    let center = meanPole(best.map((p) => p.v), best[0].v);
    const members = near(center, left);
    center = meanPole(members.map((p) => p.v), center);
    sets.push({ ...fromPole(center), members: members.map((p) => p.id) });
    left = left.filter((p) => !members.includes(p));
  }
  sets.sort((a, b) => b.members.length - a.members.length);
  sets.forEach((s, i) => { s.name = `J${i + 1}`; });
  return { sets, random: left.map((p) => p.id) };
}

export function strikeRose(joints, bin = 10) {
  const bins = new Array(180 / bin).fill(0);
  for (const j of joints.filter(usable)) bins[Math.floor((((j.dipDir + 270) % 360) % 180) / bin)]++;
  return bins;
}

// Schmidt (equal-area) lower hemisphere, unit radius, x east, y north.
export function project(dipDir, dip) {
  const r = Math.SQRT2 * Math.sin((dip * R) / 2);
  const tr = (dipDir + 180) * R;
  return { x: r * Math.sin(tr), y: r * Math.cos(tr) };
}

// Line common to two planes, lower hemisphere; null when the planes are within 5 degrees of parallel.
export function intersection(a, b) {
  const n1 = toPole(a.dipDir, a.dip), n2 = toPole(b.dipDir, b.dip);
  let v = [n1[1] * n2[2] - n1[2] * n2[1], n1[2] * n2[0] - n1[0] * n2[2], n1[0] * n2[1] - n1[1] * n2[0]];
  const len = Math.hypot(...v);
  if (len < Math.sin(5 * R)) return null;
  v = v.map((c) => c / len);
  if (v[2] > 0) v = v.map((c) => -c);
  return { trend: (Math.atan2(v[0], v[1]) / R + 360) % 360, plunge: Math.asin(Math.min(1, -v[2])) / R };
}
