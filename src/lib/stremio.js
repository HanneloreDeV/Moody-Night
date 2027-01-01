// Optional Stremio account access. The app calls Stremio's public API directly
// from this device. The auth key stays in this browser's local storage.

import { MOODS, genresOf } from './moods.js';

const API_URL = 'https://api.strem.io/api';
export const STREMIO_SESSION_KEY = 'moodlight.stremio.v1';

async function callApi(path, body) {
  let response;
  try {
    response = await fetch(`${API_URL}/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Could not reach Stremio. Check your connection.');
  }
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('Stremio sent an unexpected reply.');
  }
  if (data?.error) {
    const error = new Error(data.error.message || 'Stremio request failed.');
    error.code = data.error.code;
    error.wrongPass = Boolean(data.error.wrongPass);
    throw error;
  }
  return data?.result;
}

export async function loginStremio(email, password) {
  const result = await callApi('login', { email, password, facebook: false });
  if (!result?.authKey) throw new Error('Stremio did not return a login key.');
  return { authKey: result.authKey, user: result.user || {} };
}

export async function fetchStremioLibrary(authKey) {
  const result = await callApi('datastoreGet', {
    authKey,
    collection: 'libraryItem',
    all: true,
  });
  return Array.isArray(result) ? result : [];
}

export async function fetchStremioAddons(authKey) {
  const result = await callApi('addonCollectionGet', { authKey, update: true });
  return Array.isArray(result?.addons) ? result.addons : [];
}

export function loadStremioSession(storage) {
  try {
    const store = storage || globalThis.localStorage;
    const raw = store?.getItem(STREMIO_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.authKey !== 'string' || !parsed.authKey) return null;
    return {
      authKey: parsed.authKey,
      email: typeof parsed.email === 'string' ? parsed.email : '',
      addons: Array.isArray(parsed.addons)
        ? parsed.addons.filter((addon) => addon && typeof addon.name === 'string').map((addon) => ({ name: addon.name }))
        : [],
      libraryCount: Number(parsed.libraryCount) || 0,
      watchedCount: Number(parsed.watchedCount) || 0,
      syncedAt: Number(parsed.syncedAt) || 0,
    };
  } catch {
    return null;
  }
}

export function saveStremioSession(session, storage) {
  try {
    const store = storage || globalThis.localStorage;
    if (!session?.authKey) {
      store?.removeItem(STREMIO_SESSION_KEY);
      return true;
    }
    store?.setItem(STREMIO_SESSION_KEY, JSON.stringify(session));
    return true;
  } catch {
    return false;
  }
}

export function clearStremioSession(storage) {
  try {
    const store = storage || globalThis.localStorage;
    store?.removeItem(STREMIO_SESSION_KEY);
    return true;
  } catch {
    return false;
  }
}

export function moodForGenres(genres = []) {
  let best = null;
  let bestScore = 0;
  for (const mood of MOODS) {
    let score = 0;
    for (const genre of genres) score += mood.genres[genre] || 0;
    if (score > bestScore) {
      best = mood.id;
      bestScore = score;
    }
  }
  return best;
}

// Turns Stremio library items into local "opened" entries. Titles in the
// library, and titles marked as watched, count as opened.
export function activityFromStremio(items, catalog = []) {
  const byId = new Map(catalog.map((meta) => [meta.id, meta]));
  const entries = [];
  for (const item of items || []) {
    if (!item || typeof item._id !== 'string' || !item._id.startsWith('tt')) continue;
    const state = item.state || {};
    const timesWatched = Math.max(0, Math.floor(Number(state.timesWatched) || 0));
    const watched = timesWatched > 0 || Number(state.flaggedWatched) > 0 || Boolean(state.lastWatched);
    if (item.removed && !watched) continue;
    const known = byId.get(item._id);
    const meta = known || {
      id: item._id,
      name: typeof item.name === 'string' && item.name ? item.name : item._id,
      type: item.type === 'series' ? 'series' : 'movie',
      genres: [],
    };
    entries.push({
      meta,
      moodId: moodForGenres(genresOf(meta)),
      count: Math.max(1, timesWatched),
      watched,
    });
  }
  return entries;
}
