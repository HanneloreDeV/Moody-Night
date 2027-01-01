// Adds a seasonCount to each series in the bundled catalog from Cinemeta meta.
// Run with: node scripts/fetch-seasons.mjs
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchSeasonCount } from './cinemeta.mjs';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const CATALOG_FILE = path.join(scriptDir, '..', 'src', 'data', 'seedCatalog.json');
const CONCURRENCY = 8;
const PROGRESS_EVERY = 50;

const payload = JSON.parse(await fs.readFile(CATALOG_FILE, 'utf8'));
const items = payload.items || [];
const series = items.filter((item) => item.type === 'series');
const missing = series.filter((item) => !(Number(item.seasonCount) > 0));
console.log(`Fetching season counts for ${missing.length} of ${series.length} series...`);

let nextIndex = 0;
let done = 0;
let failed = 0;

function reportProgress() {
  done += 1;
  if (done % PROGRESS_EVERY === 0 || done === missing.length) {
    console.log(`Progress: ${done}/${missing.length} (failed ${failed})`);
  }
}

async function worker() {
  while (nextIndex < missing.length) {
    const item = missing[nextIndex];
    nextIndex += 1;
    try {
      const count = await fetchSeasonCount(item.id);
      if (count) item.seasonCount = count;
      else failed += 1;
    } catch {
      failed += 1;
    }
    reportProgress();
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, worker));

payload.generatedAt = new Date().toISOString();
await fs.writeFile(CATALOG_FILE, JSON.stringify(payload));

const withCount = series.filter((item) => Number(item.seasonCount) > 0).length;
console.log(`Saved seasonCount. Series with a count: ${withCount}/${series.length}, failed: ${failed}`);
