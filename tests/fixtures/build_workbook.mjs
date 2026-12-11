// Writes data.xlsx (with analysis sheets) for the practice session through the real export path.
import { writeFileSync } from 'node:fs';
import { analyzedPractice } from './analyzed.mjs';
const { buildZip } = await import('../../js/export.js');

const { session, results } = await analyzedPractice();
const bytes = await buildZip(session, { get: async () => null, getAnnotated: async () => null, results }, 'uint8array');
const zip = await JSZip.loadAsync(bytes);
writeFileSync(process.argv[2], await zip.file('data.xlsx').async('uint8array'));
