// Practice session with sets applied by automatic grouping, plus analysis results per station (shared by tests).
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
globalThis.JSZip ??= require('../../vendor/jszip.min.js');
globalThis.XLSX ??= require('../../vendor/xlsx.full.min.js');
const { clusterSets } = await import('../../js/structure.js');
const { analyzeStation } = await import('../../js/analysis.js');
const { buildConclusion } = await import('../../js/conclusion.js');

export async function analyzedPractice() {
  const zip = await JSZip.loadAsync(readFileSync(new URL('./Latihan_RockMass_dummy.zip', import.meta.url)));
  const session = JSON.parse(await zip.file('sesi.json').async('string'));
  const results = new Map();
  for (const st of session.stations) {
    const r = clusterSets(st.joints);
    for (const j of st.joints) j.set = r.sets.find((x) => x.members.includes(j.id))?.name ?? '';
    const result = analyzeStation(st);
    results.set(st.id, { result, conclusion: buildConclusion(result, st) });
  }
  return { session, results };
}
