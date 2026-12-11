// Outcrop photo + joint lines. Line points are normalized 0..1 to the photo size.
import { uid } from './model.js';

const COLORS = { J1: '#d7191c', J2: '#1f5fd1', J3: '#0b7a3e', J4: '#e66b00', J5: '#9a6b00', J6: '#008b8b', bedding: '#111111', sesar: '#7b2cbf' };
export const setColor = (set) => COLORS[set] || '#c2185b';

export const toNorm = (px, py, w, h) => ({ x: px / w, y: py / h });

function segDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = dx || dy ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export function hitTest(lines, nx, ny, tol) {
  let best = null, bestD = tol;
  for (const l of lines) {
    for (let i = 1; i < l.points.length; i++) {
      const d = segDist({ x: nx, y: ny }, l.points[i - 1], l.points[i]);
      if (d <= bestD) { bestD = d; best = l.id; }
    }
  }
  return best;
}

// Ramer–Douglas–Peucker: turns a shaky finger stroke into a clean line.
export function simplify(pts, tol) {
  if (pts.length < 3) return pts.slice();
  let idx = 0, max = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = segDist(pts[i], pts[0], pts[pts.length - 1]);
    if (d > max) { max = d; idx = i; }
  }
  if (max <= tol) return [pts[0], pts[pts.length - 1]];
  return [...simplify(pts.slice(0, idx + 1), tol).slice(0, -1), ...simplify(pts.slice(idx), tol)];
}

export function fitSize(w, h, maxEdge) {
  const k = Math.min(1, maxEdge / Math.max(w, h));
  return { w: Math.round(w * k), h: Math.round(h * k) };
}

const toBlob = (canvas) => new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('gambar gagal dibuat'))), 'image/jpeg', 0.85));

// shortcut: decodes the full image first; fine for 12-16 MP tablet cameras, revisit for 48 MP+ phones.
export async function compressImage(file, maxEdge = 2560) {
  const bmp = await createImageBitmap(file);
  const { w, h } = fitSize(bmp.width, bmp.height, maxEdge);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return toBlob(c);
}

// lwFixed: screen editor passes a width in image px that looks constant on screen.
function drawLines(ctx, w, h, lines, station, selectedId, lwFixed) {
  const lw = lwFixed || Math.max(3, Math.round(Math.max(w, h) / 300));
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.font = `bold ${lw * 6}px system-ui, sans-serif`;
  for (const l of lines) {
    const j = station.joints.find((x) => x.id === l.jointId);
    const set = j?.set || '';
    const label = j?.no || '?';
    const pts = l.points.map((p) => [p.x * w, p.y * h]);
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = '#fff'; ctx.lineWidth = lw + 4; ctx.stroke();
    ctx.strokeStyle = setColor(set); ctx.lineWidth = l.id === selectedId ? lw * 2 : lw; ctx.stroke();
    const [ex, ey] = pts[pts.length - 1];
    ctx.lineWidth = lw; ctx.strokeStyle = '#fff'; ctx.strokeText(label, ex + lw * 2, ey);
    ctx.fillStyle = setColor(set); ctx.fillText(label, ex + lw * 2, ey);
  }
}

export async function renderAnnotated(blob, lines, station) {
  const bmp = await createImageBitmap(blob);
  const c = document.createElement('canvas');
  c.width = bmp.width; c.height = bmp.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(bmp, 0, 0);
  bmp.close();
  drawLines(ctx, c.width, c.height, lines, station);
  return toBlob(c);
}

// Editor: one finger draws (mode 'draw') or pans/taps (mode 'pan'); two fingers zoom.
export async function mountEditor(container, blob, photo, station, { onChange, onSelect }) {
  const bmp = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.className = 'photo-canvas';
  container.replaceChildren(canvas);
  const ctx = canvas.getContext('2d');
  const st = { mode: 'pan', jointId: null, selected: null, scale: 1, ox: 0, oy: 0, fitScale: 1 };
  const ptrs = new Map();
  let stroke = null, pinch = null, tapStart = null;

  function fit() {
    const r = container.getBoundingClientRect();
    canvas.width = r.width * devicePixelRatio; canvas.height = r.height * devicePixelRatio;
    st.scale = st.fitScale = Math.min(canvas.width / bmp.width, canvas.height / bmp.height);
    st.ox = (canvas.width - bmp.width * st.scale) / 2; st.oy = (canvas.height - bmp.height * st.scale) / 2;
    draw();
  }
  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#222'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(st.scale, 0, 0, st.scale, st.ox, st.oy);
    ctx.drawImage(bmp, 0, 0);
    const lines = stroke ? [...photo.lines, { id: '_', jointId: st.jointId, points: stroke }] : photo.lines;
    drawLines(ctx, bmp.width, bmp.height, lines, station, st.selected, (2.5 * devicePixelRatio) / st.scale);
  }
  const toImg = (e) => {
    const r = canvas.getBoundingClientRect();
    const cx = (e.clientX - r.left) * devicePixelRatio, cy = (e.clientY - r.top) * devicePixelRatio;
    const p = toNorm((cx - st.ox) / st.scale, (cy - st.oy) / st.scale, bmp.width, bmp.height);
    return { x: Math.min(1, Math.max(0, p.x)), y: Math.min(1, Math.max(0, p.y)) }; // lines stay on the photo
  };

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2) {
      stroke = null; tapStart = null;
      const [a, b] = [...ptrs.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
    } else if (st.mode === 'draw' && st.jointId) {
      stroke = [toImg(e)];
    } else {
      tapStart = { x: e.clientX, y: e.clientY, moved: false };
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!ptrs.has(e.pointerId)) return;
    const prev = ptrs.get(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      const r = canvas.getBoundingClientRect(), px = (cx - r.left) * devicePixelRatio, py = (cy - r.top) * devicePixelRatio;
      const k = Math.min(Math.max(st.scale * (d / pinch.d), st.fitScale * 0.5), st.fitScale * 12) / st.scale;
      st.ox = px - (px - st.ox) * k + (cx - pinch.cx) * devicePixelRatio;
      st.oy = py - (py - st.oy) * k + (cy - pinch.cy) * devicePixelRatio;
      st.scale *= k;
      pinch = { d, cx, cy };
    } else if (stroke) {
      stroke.push(toImg(e));
    } else if (tapStart) {
      if (Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y) > 8) tapStart.moved = true;
      if (tapStart.moved) { st.ox += (e.clientX - prev.x) * devicePixelRatio; st.oy += (e.clientY - prev.y) * devicePixelRatio; }
    }
    draw();
  });
  const end = (e) => {
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = null;
    if (stroke) {
      const pts = simplify(stroke, 0.004);
      stroke = null;
      const len = pts.reduce((s, p, i) => (i ? s + Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) : 0), 0);
      if (len > 0.01) { photo.lines.push({ id: uid(), jointId: st.jointId, points: pts }); onChange(); }
    } else if (tapStart && !tapStart.moved && e.type === 'pointerup') {
      const p = toImg(e);
      st.selected = hitTest(photo.lines, p.x, p.y, 0.03 / Math.max(1, st.scale * bmp.width / canvas.width));
      onSelect(st.selected);
    }
    tapStart = null;
    draw();
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  const ro = new ResizeObserver(fit);
  ro.observe(container);

  return {
    setMode(m) { st.mode = m; },
    setJoint(id) { st.jointId = id; },
    deleteSelected() {
      if (!st.selected) return;
      photo.lines = photo.lines.filter((l) => l.id !== st.selected);
      st.selected = null; onSelect(null); onChange(); draw();
    },
    redraw: draw,
    destroy() { ro.disconnect(); bmp.close(); },
  };
}
