import { LITHO_UCS } from './tables.js';

export const uid = () => Math.random().toString(36).slice(2, 10);

const RANK = { literatur: 1, estimasi: 2, lab: 3 };

export function newSession() {
  return { id: uid(), createdAt: new Date().toISOString(), exported: false, settings: { orientFormat: 'dipdir' }, stations: [] };
}

export function addStation(session, { pit = null } = {}) {
  const n = session.stations.reduce((m, s) => Math.max(m, Number(s.id.match(/(\d+)$/)?.[1] || 0)), 0) + 1;
  const st = {
    id: `ST-${String(n).padStart(2, '0')}`, pit, blok: '', time: new Date().toISOString(),
    lat: null, lon: null, gpsAcc: null,
    slopeDipDir: null, slopeDip: null, slopeHeight: null, slopeType: null, excavation: null,
    litho: null, lithoNote: '', weathering: null, strength: null,
    ucs: { value: null, source: null }, pli: null, schmidt: null,
    rqd: null, jv: null, water: null,
    gsiStructure: null, gsiSurface: null, gsiHetero: null, gsi: null,
    note: '', joints: [], photos: [],
  };
  session.stations.push(st);
  return st;
}

// Each measurement gets a number; the set is assigned later, after the rose diagram.
export function addJoint(station, copyFromId) {
  const src = copyFromId && station.joints.find((j) => j.id === copyFromId);
  const no = `K${Math.max(0, ...station.joints.map((x) => Number(/^K(\d+)$/.exec(x.no)?.[1] || 0))) + 1}`;
  const j = src
    ? { ...src, id: uid(), no, dipDir: null, dip: null, src: null, note: '' }
    : {
        id: uid(), no, set: '', planeType: 'kekar',
        dipDir: null, dip: null, spacing: null, persistence: null, aperture: null, roughness: null, jrc: null,
        infilling: null, infillType: '', weathering: null, water: null, jr: null, ja: null, note: '',
      };
  station.joints.push(j);
  return j;
}

// Precedence lab > estimasi > literatur; a lower-ranked source never replaces a higher one.
export function setUcs(station, value, source) {
  const cur = station.ucs;
  if (cur.value != null && RANK[cur.source] > RANK[source]) return;
  station.ucs = { value, source: value == null ? null : source };
}

export function autoLiteratureUcs(station) {
  const lit = LITHO_UCS.find((l) => l.litho === station.litho);
  if (station.ucs.value != null && station.ucs.source !== 'literatur') return;
  station.ucs = lit ? { value: lit.ucsMPa, source: 'literatur' } : { value: null, source: null };
}

export function removeStation(session, id) {
  session.stations = session.stations.filter((s) => s.id !== id);
}

export function removeJoint(station, jointId) {
  station.joints = station.joints.filter((j) => j.id !== jointId);
  for (const p of station.photos) p.lines = p.lines.filter((l) => l.jointId !== jointId);
}

// Analysis parameters per station; anything the user has not set falls back to the stated default.
export function analysisParams(station) {
  return { phi: 30, lateral: 20, srf: 2.5, mi: null, D: null, ...station.analysis };
}
