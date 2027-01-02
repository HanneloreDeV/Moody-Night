import seedData from '../data/seedCatalog.json';
import { MIN_RATING } from './recommend.js';
import { largerBackground, largerPoster } from './format.js';
import { slugify } from './route.js';

export const SEED_CATALOG = seedData.items;
export const CATALOG_CACHE_KEY = 'moodlight.catalog.v2';
export const CACHE_MAX_AGE = 6 * 60 * 60 * 1000;
const BASE = 'https://v3-cinemeta.strem.io';

const MOVIE_GENRES = [
  'Action', 'Adventure', 'Animation', 'Biography', 'Comedy', 'Crime', 'Documentary',
  'Drama', 'Family', 'Fantasy', 'History', 'Horror', 'Mystery', 'Romance', 'Sci-Fi',
  'Sport', 'Thriller', 'War', 'Western',
];
const SERIES_GENRES = [...MOVIE_GENRES, 'Reality-TV', 'Talk-Show', 'Game-Show'];
const RECENT_YEARS = ['2026', '2025', '2024'];

function buildLivePaths() {
  const paths = [];
  for (const type of ['movie', 'series']) {
    const genres = type === 'movie' ? MOVIE_GENRES : SERIES_GENRES;
    for (const skip of [0, 50, 100, 150]) paths.push(`/catalog/${type}/top/skip=${skip}.json`);
    for (const skip of [0, 50, 100]) paths.push(`/catalog/${type}/imdbRating/skip=${skip}.json`);
    for (const genre of genres) paths.push(`/catalog/${type}/top/genre=${encodeURIComponent(genre)}.json`);
    for (const year of RECENT_YEARS) paths.push(`/catalog/${type}/year/genre=${year}.json`);
  }
  return paths;
}

const LIVE_PATHS = buildLivePaths();
const LIVE_CONCURRENCY = 8;

async function mapWithLimit(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

const cinemetaCache = new Map();

async function fetchCinemetaInfo(meta, fetchImpl = globalThis.fetch) {
  if (!meta?.id || typeof fetchImpl !== 'function') return null;
  const type = meta.type === 'series' ? 'series' : 'movie';
  const key = `${type}/${meta.id}`;
  if (cinemetaCache.has(key)) return cinemetaCache.get(key);
  const promise = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetchImpl(`${BASE}/meta/${type}/${encodeURIComponent(meta.id)}.json`, { signal: controller.signal });
      if (!response.ok) throw new Error(`Stremio meta returned ${response.status}`);
      const data = await response.json();
      return data?.meta || null;
    } catch {
      cinemetaCache.delete(key);
      return null;
    } finally {
      clearTimeout(timer);
    }
  })();
  cinemetaCache.set(key, promise);
  return promise;
}

export async function fetchCinemetaTitle(meta, fetchImpl = globalThis.fetch) {
  const info = await fetchCinemetaInfo(meta, fetchImpl);
  if (!info) return null;
  const genres = (info.genres || info.genre || []).filter((genre) => typeof genre === 'string');
  const rating = Number.parseFloat(info.imdbRating ?? info.rating);
  const videos = Array.isArray(info.videos) ? info.videos : [];
  const seasons = new Set();
  for (const video of videos) {
    if (Number.isFinite(Number(video?.season)) && Number(video.season) > 0) seasons.add(Number(video.season));
  }
  return {
    id: meta.id,
    type: info.type === 'series' || meta.type === 'series' ? 'series' : 'movie',
    name: String(info.name || meta.name || meta.id).trim(),
    year: String(info.year || info.releaseInfo || '').match(/\d{4}/)?.[0] || '',
    rating: Number.isFinite(rating) ? rating : 0,
    popularity: Number(Number(info.popularity ?? 0).toFixed(4)) || 0,
    genres: [...new Set(genres)],
    runtimeMinutes: parseRuntime(info.runtime),
    runtime: info.runtime || '',
    description: String(info.description || '').replace(/\s+/g, ' ').trim().slice(0, 420),
    poster: largerPoster(info.poster),
    background: largerBackground(info.background),
    logo: (info.logo || '').replace(/\/(small|large)\//, '/medium/'),
    seasonCount: seasons.size || undefined,
  };
}

export async function fetchCinemetaBySlug(type, slug, fetchImpl = globalThis.fetch) {
  if (!slug || typeof fetchImpl !== 'function') return null;
  const kind = type === 'series' ? 'series' : 'movie';
  try {
    const response = await fetchImpl(`${BASE}/catalog/${kind}/top/search=${encodeURIComponent(slug.replace(/-/g, ' '))}.json`);
    if (!response.ok) return null;
    const data = await response.json();
    const metas = Array.isArray(data?.metas) ? data.metas : [];
    const match = metas.find((meta) => /^tt\d+$/.test(meta?.id || '') && slugify(meta?.name) === slug);
    if (!match) return null;
    return fetchCinemetaTitle({ id: match.id, type: kind, name: match.name }, fetchImpl);
  } catch {
    return null;
  }
}

export async function fetchTitleExtra(meta, fetchImpl = globalThis.fetch) {
  const info = await fetchCinemetaInfo(meta, fetchImpl);
  if (!info) return null;
  const trailers = [...new Set([
    ...(Array.isArray(info.trailers) ? info.trailers.map((trailer) => trailer?.source) : []),
    ...(Array.isArray(info.trailerStreams) ? info.trailerStreams.map((trailer) => trailer?.ytId) : []),
  ].filter((id) => typeof id === 'string' && /^[\w-]{6,}$/.test(id)))];
  return {
    trailers,
    moviedbId: info.moviedb_id ? String(info.moviedb_id) : '',
    cast: Array.isArray(info.cast) ? info.cast.filter((name) => typeof name === 'string').slice(0, 4) : [],
    director: Array.isArray(info.director) ? info.director.filter((name) => typeof name === 'string') : [],
    awards: typeof info.awards === 'string' ? info.awards : '',
    imdbId: typeof info.imdb_id === 'string' && info.imdb_id ? info.imdb_id : meta.id,
  };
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

function normalizeLive(raw) {
  if (!raw?.id || !/^tt\d+$/.test(raw.id)) return null;
  const rating = Number.parseFloat(raw.imdbRating);
  if (!Number.isFinite(rating) || rating < MIN_RATING) return null;
  const genres = (raw.genres || raw.genre || []).filter((genre) => typeof genre === 'string');
  if (!genres.length) return null;
  const poster = largerPoster(raw.poster);
  if (!poster) return null;
  return {
    id: raw.id,
    type: raw.type === 'series' ? 'series' : 'movie',
    name: String(raw.name || '').trim(),
    year: String(raw.year || raw.releaseInfo || '').match(/\d{4}/)?.[0] || '',
    rating,
    popularity: Number(Number(raw.popularity ?? raw.popularities?.stremio ?? 0).toFixed(4)),
    genres: [...new Set(genres)],
    runtimeMinutes: parseRuntime(raw.runtime),
    runtime: raw.runtime || '',
    description: String(raw.description || '').replace(/\s+/g, ' ').trim().slice(0, 420),
    poster,
    background: largerBackground(raw.background),
    logo: (raw.logo || '').replace(/\/(small|large)\//, '/medium/'),
  };
}

function fillMissing(item, existing) {
  const next = { ...existing, ...item };
  for (const key of ['year', 'runtime', 'description', 'background', 'logo']) {
    if (!item[key] && existing[key]) next[key] = existing[key];
  }
  if (!item.runtimeMinutes && existing.runtimeMinutes) next.runtimeMinutes = existing.runtimeMinutes;
  if (!item.seasonCount && existing.seasonCount) next.seasonCount = existing.seasonCount;
  if (!item.genres?.length) next.genres = existing.genres;
  return next;
}

export function mergeCatalogs(base, incoming) {
  const map = new Map((base || []).map((item) => [item.id, item]));
  for (const item of incoming || []) {
    if (!item?.id) continue;
    const existing = map.get(item.id);
    map.set(item.id, existing ? fillMissing(item, existing) : item);
  }
  return [...map.values()];
}

function readCache(storage) {
  try {
    const raw = (storage || globalThis.localStorage)?.getItem(CATALOG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed?.items) || !parsed.items.length) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(items, now, storage) {
  try {
    (storage || globalThis.localStorage)?.setItem(CATALOG_CACHE_KEY, JSON.stringify({ savedAt: now, items }));
  } catch {
    // Storage may be full or blocked. The app still works with the seed catalog.
  }
}

export function getStartingCatalog(storage) {
  const cache = readCache(storage);
  return cache ? mergeCatalogs(SEED_CATALOG, cache.items) : SEED_CATALOG;
}

export async function fetchLiveItems(fetchImpl = globalThis.fetch) {
  if (typeof fetchImpl !== 'function') return [];
  const results = await mapWithLimit(LIVE_PATHS, LIVE_CONCURRENCY, async (pathname) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetchImpl(BASE + pathname, { signal: controller.signal });
      if (!response.ok) throw new Error(`Stremio catalog returned ${response.status}`);
      const data = await response.json();
      return Array.isArray(data?.metas) ? data.metas : [];
    } catch {
      // One failed list must not stop the other lists.
      return [];
    } finally {
      clearTimeout(timer);
    }
  });
  const byId = new Map();
  for (const list of results) {
    for (const raw of list) {
      const item = normalizeLive(raw);
      if (item) byId.set(item.id, item);
    }
  }
  return [...byId.values()];
}

export async function refreshCatalog({
  storage,
  fetchImpl = globalThis.fetch,
  now = Date.now(),
  force = false,
} = {}) {
  const cache = readCache(storage);
  if (!force && cache && now - Number(cache.savedAt || 0) < CACHE_MAX_AGE) {
    return { items: mergeCatalogs(SEED_CATALOG, cache.items), source: 'cache', updated: false, savedAt: cache.savedAt };
  }
  try {
    const live = await fetchLiveItems(fetchImpl);
    if (!live.length) throw new Error('No Stremio catalog data was available');
    writeCache(live, now, storage);
    return { items: mergeCatalogs(SEED_CATALOG, live), source: 'live', updated: true, savedAt: now };
  } catch (error) {
    if (cache) {
      return {
        items: mergeCatalogs(SEED_CATALOG, cache.items),
        source: 'cache',
        updated: false,
        savedAt: cache.savedAt,
        error: error.message,
      };
    }
    return { items: SEED_CATALOG, source: 'seed', updated: false, error: error.message };
  }
}
