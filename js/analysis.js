// Runs every method for one station and collects what is missing.
import { setSummaries, setKey } from './sets.js';
import { rmrBasic, criticalForRmr } from './rmr.js';
import { smrAll } from './smr.js';
import { qValue } from './q.js';
import { hoekBrown, hbDefaults } from './hoekbrown.js';
import { kinematics } from './kinematic.js';
import { analysisParams } from './model.js';

const INPUT_FIELDS = ['slopeDipDir', 'slopeDip', 'slopeHeight', 'excavation', 'litho', 'weathering', 'strength', 'ucs', 'rqd', 'jv', 'water', 'gsi', 'analysis'];
const JOINT_FIELDS = ['set', 'planeType', 'dipDir', 'dip', 'spacing', 'persistence', 'aperture', 'roughness', 'infilling', 'weathering', 'water', 'jr', 'ja'];

function hash(obj) {
  const s = JSON.stringify(obj);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

export function analyzeStation(station) {
  const params = analysisParams(station);
  const kekar = station.joints.filter((j) => (j.planeType ?? 'kekar') === 'kekar' && j.dipDir != null);
  // Measured joints that were never grouped: nothing can be judged yet, even if bedding exists.
  const grouped = !kekar.length || kekar.some((j) => j.set);
  const sums = grouped ? setSummaries(station) : [];
  const random = station.joints.filter((j) => !setKey(j) && j.dipDir != null).length;
  const missing = [];
  if (!sums.length) missing.push('Kelompokkan set dulu');

  // RMRb is common to every set, so ranking sets by F1·F2·F3 + F4 alone gives the SMR order.
  const adj = smrAll(0, station, sums);
  const critical = criticalForRmr(sums, adj.items.length ? adj : null);
  const rmr = sums.length ? rmrBasic(station, critical.set) : { ok: false, missing: [] };
  const smr = rmr.ok ? smrAll(rmr.value, station, sums) : { items: [], min: null, missing: adj.missing };
  const q = sums.length ? qValue(station, sums, random, params.srf) : { ok: false, missing: [] };
  const hbIn = hbDefaults(station, params);
  const hbMissing = [hbIn.gsi == null && 'GSI', hbIn.mi == null && 'mi (isi di parameter analisis)', hbIn.D == null && 'D atau metode penggalian'].filter(Boolean);
  const hb = hbMissing.length ? null : { ...hbIn, ...hoekBrown(hbIn) };
  const kin = kinematics(station, sums, params);

  for (const m of [...(rmr.missing || []), ...smr.missing, ...(q.missing || []), ...hbMissing]) if (!missing.includes(m)) missing.push(m);
  const inputHash = hash([INPUT_FIELDS.map((f) => station[f]), station.joints.map((j) => JOINT_FIELDS.map((f) => j[f]))]);
  return { missing, params, sets: sums, random, critical, rmr, smr, q, hb, kin, inputHash };
}
