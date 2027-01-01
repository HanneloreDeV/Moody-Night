// Builds the bundled starter catalog from Stremio's Cinemeta addon.
// Run with: npm run catalog
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CINEMETA_BASE, fetchJson, fetchSeasonCount, runPool } from './cinemeta.mjs';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const OUTPUT_FILE = path.join(scriptDir, '..', 'src', 'data', 'seedCatalog.json');
const MIN_RATING = 6.5;
const CONCURRENCY = 6;
const SEASON_CONCURRENCY = 8;
const DAY_MS = 86400000;

const MOVIE_GENRES = [
  'Action', 'Adventure', 'Animation', 'Biography', 'Comedy', 'Crime', 'Documentary',
  'Drama', 'Family', 'Fantasy', 'History', 'Horror', 'Mystery', 'Romance', 'Sci-Fi',
  'Thriller', 'War', 'Western',
];
const SERIES_GENRES = [...MOVIE_GENRES, 'Reality-TV', 'Talk-Show', 'Game-Show'];

function buildCatalogPaths() {
  const paths = [];
  for (const type of ['movie', 'series']) {
    paths.push(`/catalog/${type}/top.json`);
    paths.push(`/catalog/${type}/top/skip=50.json`);
    paths.push(`/catalog/${type}/imdbRating.json`);
    paths.push(`/catalog/${type}/imdbRating/skip=50.json`);

    const genres = type === 'movie' ? MOVIE_GENRES : SERIES_GENRES;
    for (const genre of genres) {
      paths.push(`/catalog/${type}/imdbRating/genre=${encodeURIComponent(genre)}.json`);
    }
  }
  return paths;
}

async function fetchCatalog(pathname) {
  const url = CINEMETA_BASE + pathname;
  const data = await fetchJson(url);
  if (!Array.isArray(data?.metas)) throw new Error(`No metas in ${pathname}`);
  return data.metas;
}

function parseRuntime(value) {
  if (!value) return null;
  const text = String(value);
  const hours = Number(text.match(/(\d+)\s*h/)?.[1] || 0);
  const minutes = Number(text.match(/(\d+)\s*min/)?.[1] || 0);
  if (!hours && !minutes && /^\d+$/.test(text)) return Number(text);
  const total = hours * 60 + minutes;
  return total > 0 ? total : null;
}

function resizeImageUrl(url, size) {
  if (!url) return '';
  return url.replace(/\/(small|medium|large)\//, `/${size}/`);
}

// Returns a clean catalog item, or null when the title is not usable.
function normalizeMeta(meta) {
  if (!meta?.id || !/^tt\d+$/.test(meta.id)) return null;

  const rating = Number.parseFloat(meta.imdbRating);
  if (!Number.isFinite(rating) || rating < MIN_RATING) return null;

  const genres = (meta.genres || meta.genre || []).filter((genre) => typeof genre === 'string');
  if (!genres.length) return null;

  const released = meta.released ? new Date(meta.released) : null;
  const releasedTime = released && !Number.isNaN(released.getTime()) ? released.getTime() : null;
  if (releasedTime && releasedTime > Date.now() + 7 * DAY_MS) return null;

  const year = String(meta.year || meta.releaseInfo || '').match(/\d{4}/)?.[0] || '';
  const releasedYear = releasedTime ? released.getUTCFullYear() : Number(year);
  if (releasedYear && releasedYear > new Date().getFullYear()) return null;

  const poster = resizeImageUrl(meta.poster, 'medium');
  if (!poster) return null;

  const popularity = Number(meta.popularity ?? meta.popularities?.stremio ?? 0) || 0;

  return {
    id: meta.id,
    type: meta.type === 'series' ? 'series' : 'movie',
    name: String(meta.name || '').trim(),
    year,
    rating,
    popularity: Number(popularity.toFixed(4)),
    genres: [...new Set(genres)],
    runtimeMinutes: parseRuntime(meta.runtime),
    runtime: meta.runtime || '',
    description: String(meta.description || '').replace(/\s+/g, ' ').trim().slice(0, 420),
    poster,
    background: resizeImageUrl(meta.background, 'large'),
    logo: resizeImageUrl(meta.logo, 'medium'),
  };
}

function fillMissingFields(existing, meta) {
  for (const [key, value] of Object.entries(meta)) {
    if ((existing[key] === undefined || existing[key] === '' || existing[key] === null) && value) {
      existing[key] = value;
    }
  }
}

function byPopularity(a, b) {
  return b.popularity - a.popularity || b.rating - a.rating || a.name.localeCompare(b.name);
}

function printSummary(items) {
  const movies = items.filter((item) => item.type === 'movie');
  const series = items.filter((item) => item.type === 'series');
  const seriesWithRuntime = series.filter((item) => item.runtimeMinutes).length;

  const genreCounts = {};
  for (const item of items) {
    for (const genre of item.genres) genreCounts[genre] = (genreCounts[genre] || 0) + 1;
  }
  const topGenres = Object.entries(genreCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 24)
    .map(([genre, count]) => `${genre}:${count}`)
    .join(', ');
  const highestRated = [...items]
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 12)
    .map((item) => `${item.name} (${item.rating})`)
    .join(', ');
  const mostPopular = [...items]
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, 10)
    .map((item) => `${item.name} [${item.type}]`)
    .join(', ');

  console.log(`Wrote ${items.length} titles (${movies.length} movies, ${series.length} series) to ${OUTPUT_FILE}`);
  console.log(`Series with runtime: ${seriesWithRuntime}/${series.length}`);
  console.log('Top genres:', topGenres);
  console.log('Highest rated:', highestRated);
  console.log('Most popular:', mostPopular);
}

const catalogPaths = buildCatalogPaths();
console.log(`Fetching ${catalogPaths.length} Stremio Cinemeta catalogs...`);
const batches = await runPool(catalogPaths, fetchCatalog, CONCURRENCY);

const itemsById = new Map();
for (const metas of batches) {
  for (const raw of metas || []) {
    const meta = normalizeMeta(raw);
    if (!meta) continue;
    const existing = itemsById.get(meta.id);
    if (existing) fillMissingFields(existing, meta);
    else itemsById.set(meta.id, meta);
  }
}

const items = [...itemsById.values()].sort(byPopularity);

// Season counts are not in catalog previews, so read them from series meta.
const seriesIds = items.filter((item) => item.type === 'series').map((item) => item.id);
console.log(`Fetching season counts for ${seriesIds.length} series...`);
const seasonCounts = await runPool(seriesIds, fetchSeasonCount, SEASON_CONCURRENCY);
seriesIds.forEach((id, index) => {
  const count = seasonCounts[index];
  const item = itemsById.get(id);
  if (item && Number.isInteger(count) && count > 0) item.seasonCount = count;
});

const payload = {
  source: 'Stremio Cinemeta (v3-cinemeta.strem.io)',
  generatedAt: new Date().toISOString(),
  items,
};
await fs.mkdir(path.dirname(OUTPUT_FILE), { recursive: true });
await fs.writeFile(OUTPUT_FILE, JSON.stringify(payload));
printSummary(items);
