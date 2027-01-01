// Shared helpers for the Cinemeta catalog scripts.
export const CINEMETA_BASE = 'https://v3-cinemeta.strem.io';

// Runs a worker over the items with a fixed number of parallel jobs.
// A failed item becomes null in the result list.
export async function runPool(items, worker, concurrency = 6) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function runWorker() {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      try {
        results[index] = await worker(items[index]);
      } catch (error) {
        console.warn(`Skipped ${items[index]}: ${error.message}`);
        results[index] = null;
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, runWorker));
  return results;
}

export async function fetchJson(url, timeoutMs = 30000) {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response.json();
}

export function countSeasons(meta) {
  const videos = Array.isArray(meta?.videos) ? meta.videos : [];
  const seasons = videos
    .map((video) => Number(video.season))
    .filter((season) => Number.isFinite(season) && season > 0);
  return new Set(seasons).size || null;
}

export async function fetchSeasonCount(id, retriesLeft = 1) {
  try {
    const data = await fetchJson(`${CINEMETA_BASE}/meta/series/${id}.json`, 20000);
    return countSeasons(data?.meta);
  } catch (error) {
    if (retriesLeft > 0) return fetchSeasonCount(id, retriesLeft - 1);
    throw error;
  }
}
