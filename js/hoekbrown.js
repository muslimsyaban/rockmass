// Generalised Hoek-Brown parameters (Hoek, Carranza-Torres & Corkum 2002).
import * as RT from './rating.js';

export function hoekBrown({ gsi, mi, D }) {
  return {
    mb: mi * Math.exp((gsi - 100) / (28 - 14 * D)),
    s: Math.exp((gsi - 100) / (9 - 3 * D)),
    a: 0.5 + (Math.exp(-gsi / 15) - Math.exp(-20 / 3)) / 6,
  };
}

// User values (params.mi, params.D) win over table defaults, which are flagged as assumed.
export function hbDefaults(station, params) {
  const miT = RT.rateId(RT.HB_MI, station.litho)?.rating ?? null;
  const dT = RT.rateId(RT.HB_D, station.excavation)?.rating ?? null;
  let sigci = station.ucs?.value ?? null;
  let sigciAssumed = station.ucs?.source === 'literatur';
  if ((sigci == null || sigciAssumed) && station.strength) {
    sigci = RT.rateId(RT.STRENGTH_MID, station.strength)?.rating ?? sigci; sigciAssumed = true;
  }
  return {
    mi: params.mi ?? miT, miAssumed: params.mi == null,
    D: params.D ?? dT, DAssumed: params.D == null,
    sigci, sigciAssumed: sigci != null && sigciAssumed, gsi: station.gsi ?? null,
  };
}
