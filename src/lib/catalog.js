import seedData from '../data/seedCatalog.json';
import { MIN_RATING } from './recommend.js';
import { largerBackground, largerPoster } from './format.js';

export const SEED_CATALOG = seedData.items;
export const CATALOG_CACHE_KEY = 'moodlight.catalog.v1';
export const CACHE_MAX_AGE = 6 * 60 * 60 * 1000;
const BASE = 'https://v3-cinemeta.strem.io';

const LIVE_PATHS = [
  '/catalog/movie/top.json',
  '/catalog/series/top.json',
  '/catalog/movie/top/skip=50.json',
  '/catalog/series/top/skip=50.json',
  '/catalog/movie/imdbRating.json',
  '/catalog/series/imdbRating.json',
  '/catalog/movie/imdbRating/skip=50.json',
  '/catalog/series/imdbRating/skip=50.json',
];

const titleExtraCache = new Map();

export async function fetchTitleExtra(meta, fetchImpl = globalThis.fetch) {
  if (!meta?.id || typeof fetchImpl !== 'function') return null;
  const type = meta.type === 'series' ? 'series' : 'movie';
  const key = `${type}/${meta.id}`;
  if (titleExtraCache.has(key)) return titleExtraCache.get(key);
  const promise = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetchImpl(`${BASE}/meta/${type}/${encodeURIComponent(meta.id)}.json`, { signal: controller.signal });
      if (!response.ok) throw new Error(`Stremio meta returned ${response.status}`);
      const data = await response.json();
      const info = data?.meta || {};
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
    } catch {
      titleExtraCache.delete(key);
      return null;
    } finally {
      clearTimeout(timer);
    }
  })();
  titleExtraCache.set(key, promise);
  return promise;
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
  const requests = LIVE_PATHS.map(async (pathname) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetchImpl(BASE + pathname, { signal: controller.signal });
      if (!response.ok) throw new Error(`Stremio catalog returned ${response.status}`);
      const data = await response.json();
      return Array.isArray(data?.metas) ? data.metas : [];
    } finally {
      clearTimeout(timer);
    }
  });
  const settled = await Promise.allSettled(requests);
  const byId = new Map();
  for (const result of settled) {
    if (result.status !== 'fulfilled') continue;
    for (const raw of result.value) {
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
