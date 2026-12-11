// SVG strings for the strike rose and the pole stereonet; used on screen and for the PNG in the export.
import { strikeRose, project } from './structure.js';
import { setColor } from './photo.js';

const R = Math.PI / 180;
const RAD = 120, C = 150;
const f = (n) => n.toFixed(1);
const ring = `<circle cx="${C}" cy="${C}" r="${RAD}" fill="#fff" stroke="#8e8e93" stroke-width="1.2"/>
  <line x1="${C}" y1="${C - RAD - 8}" x2="${C}" y2="${C - RAD}" stroke="#3a3a3c" stroke-width="1.5"/>
  <text x="${C}" y="${C - RAD - 12}" text-anchor="middle" font-size="13" fill="#3a3a3c">N</text>`;
const wrap = (inner, title) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" font-family="system-ui, Roboto, Arial, sans-serif">
  <text x="8" y="18" font-size="13" fill="#6c6c72">${title}</text>${inner}</svg>`;

function roseG(st) {
  const bins = strikeRose(st.joints);
  const max = Math.max(1, ...bins);
  const grid = [0.33, 0.66].map((k) => `<circle cx="${C}" cy="${C}" r="${f(RAD * k)}" fill="none" stroke="#e5e5ea"/>`).join('');
  const petals = bins.flatMap((n, i) => {
    if (!n) return [];
    const r = RAD * Math.sqrt(n / max); // area-true petals
    return [0, 180].map((off) => {
      const a0 = (i * 10 + off) * R, a1 = ((i + 1) * 10 + off) * R;
      const p = (a) => `${f(C + r * Math.sin(a))},${f(C - r * Math.cos(a))}`;
      return `<path data-petal="${i}" d="M${C},${C} L${p(a0)} A${f(r)},${f(r)} 0 0 1 ${p(a1)} Z" fill="#1f5ed8" fill-opacity=".75" stroke="#fff" stroke-width=".8"/>`;
    });
  }).join('');
  return ring + grid + petals;
}

function slopeCircle(dipDir, dip) {
  // Great circle: every line in the plane, from strike direction through dip direction to the opposite strike.
  const pts = [];
  for (let t = 0; t <= 180; t += 5) {
    const s = [Math.sin((dipDir - 90) * R), Math.cos((dipDir - 90) * R), 0];
    const d = [Math.cos(dip * R) * Math.sin(dipDir * R), Math.cos(dip * R) * Math.cos(dipDir * R), -Math.sin(dip * R)];
    const v = s.map((c, k) => Math.cos(t * R) * c + Math.sin(t * R) * d[k]);
    const pl = Math.asin(Math.min(1, -v[2])), tr = Math.atan2(v[0], v[1]);
    const r = Math.SQRT2 * Math.sin((Math.PI / 2 - pl) / 2);
    pts.push(`${f(C + RAD * r * Math.sin(tr))},${f(C - RAD * r * Math.cos(tr))}`);
  }
  return `<polyline data-slope="1" points="${pts.join(' ')}" fill="none" stroke="#3a3a3c" stroke-width="1.6" stroke-dasharray="5 4"/>`;
}

function stereoG(st) {
  const poles = st.joints.filter((j) => j.dipDir != null && j.dip != null).map((j) => {
    const p = project(j.dipDir, j.dip);
    return `<circle data-pole="${j.id}" cx="${f(C + RAD * p.x)}" cy="${f(C - RAD * p.y)}" r="4.5" fill="${setColor(j.set)}" stroke="#fff" stroke-width="1"/>`;
  }).join('');
  const slope = st.slopeDipDir != null && st.slopeDip != null ? slopeCircle(st.slopeDipDir, st.slopeDip) : '';
  const cross = `<path d="M${C - 5},${C} h10 M${C},${C - 5} v10" stroke="#c7c7cc"/>`;
  return ring + cross + slope + poles;
}

const measured = (st) => st.joints.filter((j) => j.dipDir != null && j.dip != null).length;
export const roseSvg = (st) => wrap(roseG(st), 'Roset strike');
export const stereoSvg = (st) => wrap(stereoG(st), 'Pole kekar');

export function stationChartSvg(st) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 340" width="1200" height="680" font-family="system-ui, Roboto, Arial, sans-serif">
  <rect width="600" height="340" fill="#fff"/>
  <text x="16" y="26" font-size="16" font-weight="600" fill="#111114">${String(st.id).replace(/[<&]/g, '')}, n = ${measured(st)}</text>
  <text x="16" y="330" font-size="11" fill="#6c6c72">Roset strike 10°, stereonet equal-area belahan bawah, garis putus-putus = lereng</text>
  <g transform="translate(0,25)">${roseG(st)}</g><g transform="translate(300,25)">${stereoG(st)}</g></svg>`;
}
