// Optional Stremio account access. The app calls Stremio's public API directly
// from this device. The auth key stays in this browser's local storage.

import { MOODS, genresOf } from './moods.js';

const API_URL = 'https://api.strem.io/api';
const LIKES_URL = 'https://likes.stremio.com';
export const STREMIO_SESSION_KEY = 'moodlight.stremio.v1';

async function callApi(path, body) {
  return callApiWith(globalThis.fetch, path, body);
}

async function callApiWith(fetchImpl, path, body) {
  let response;
  try {
    response = await fetchImpl(`${API_URL}/${path}`, {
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

async function fetchLikesAddonKey(authKey, status, fetchImpl) {
  const response = await fetchImpl(`${LIKES_URL}/getAddonKey?key=${encodeURIComponent(authKey)}&addon=${status}`);
  if (!response.ok) return '';
  const data = await response.json();
  return typeof data?.key === 'string' ? data.key : '';
}

export async function fetchStremioLikes(authKey, fetchImpl = globalThis.fetch) {
  if (!authKey || typeof fetchImpl !== 'function') return [];
  const statuses = ['liked', 'loved'];
  const keys = await Promise.all(statuses.map((status) =>
    fetchLikesAddonKey(authKey, status, fetchImpl).catch(() => '')));
  const entries = [];
  const requests = [];
  statuses.forEach((status, index) => {
    const addonKey = keys[index];
    if (!addonKey) return;
    entries.push(status);
    for (const type of ['movie', 'series']) {
      const url = `${LIKES_URL}/addons/${status}/movies-shows/user=${encodeURIComponent(addonKey)}/catalog/${type}/stremio-${status}-${type}.json`;
      requests.push(
        fetchImpl(url)
          .then((response) => (response.ok ? response.json() : null))
          .then((data) => (Array.isArray(data?.metas) ? data.metas : []).map((meta) => ({
            id: meta?.id,
            name: typeof meta?.name === 'string' ? meta.name : '',
            type: type,
            poster: typeof meta?.poster === 'string' ? meta.poster : '',
            status,
          })))
          .catch(() => []),
      );
    }
  });
  if (!entries.length) throw new Error('Could not load your Stremio likes.');
  const lists = await Promise.all(requests);
  const byId = new Map();
  for (const list of lists) {
    for (const entry of list) {
      if (!entry.id || !String(entry.id).startsWith('tt')) continue;
      const existing = byId.get(entry.id);
      if (existing?.status === 'loved' && entry.status !== 'loved') continue;
      byId.set(entry.id, {
        ...entry,
        name: entry.name || existing?.name || entry.id,
        poster: entry.poster || existing?.poster || '',
      });
    }
  }
  return [...byId.values()];
}

export async function setStremioLibrarySaved(authKey, meta, saved, fetchImpl = globalThis.fetch) {
  if (!authKey) throw new Error('Sign in to Stremio first.');
  const existing = await readStremioLibraryItem(authKey, meta.id, fetchImpl);
  const now = new Date().toISOString();
  const item = existing
    ? { ...existing, removed: !saved, temp: false, _mtime: now }
    : { ...libraryItemBase(meta, now), removed: !saved };
  await callApiWith(fetchImpl, 'datastorePut', {
    authKey,
    collection: 'libraryItem',
    changes: [item],
  });
  return item;
}

async function readStremioLibraryItem(authKey, id, fetchImpl) {
  try {
    const result = await callApiWith(fetchImpl, 'datastoreGet', {
      authKey,
      collection: 'libraryItem',
      ids: [id],
    });
    return Array.isArray(result) ? result.find((item) => item?._id === id) || null : null;
  } catch {
    return null;
  }
}

function libraryItemBase(meta, now) {
  return {
    _id: meta.id,
    name: meta.name || meta.id,
    type: meta.type === 'series' ? 'series' : 'movie',
    poster: meta.poster || '',
    posterShape: 'poster',
    removed: false,
    temp: false,
    _ctime: now,
    _mtime: now,
    state: {},
  };
}

export async function setStremioLibraryWatched(authKey, meta, watched, fetchImpl = globalThis.fetch) {
  if (!authKey) throw new Error('Sign in to Stremio first.');
  const existing = await readStremioLibraryItem(authKey, meta.id, fetchImpl);
  const now = new Date().toISOString();
  const previousState = existing?.state || {};
  const previousCount = Math.max(0, Math.floor(Number(previousState.timesWatched) || 0));
  const state = {
    ...previousState,
    timesWatched: watched ? Math.max(1, previousCount) : 0,
    flaggedWatched: watched ? 1 : 0,
    timeOffset: 0,
    lastWatched: watched ? now : null,
  };
  // Marking a title as watched must not add it to the saved library. A new
  // watched entry is stored as removed, and an existing entry keeps its saved
  // status, so watched titles stay out of "Save for later".
  const item = existing
    ? { ...existing, temp: false, _mtime: now, state, removed: Boolean(existing.removed) }
    : { ...libraryItemBase(meta, now), removed: true, temp: false, _mtime: now, state };
  await callApiWith(fetchImpl, 'datastorePut', {
    authKey,
    collection: 'libraryItem',
    changes: [item],
  });
  return item;
}

export async function fetchStremioTitleState(authKey, meta, fetchImpl = globalThis.fetch) {
  if (!authKey || !meta?.id || typeof fetchImpl !== 'function') return null;
  const mediaType = meta.type === 'series' ? 'series' : 'movie';
  const state = {};
  try {
    const response = await fetchImpl(
      `${LIKES_URL}/api/get_status?authToken=${encodeURIComponent(authKey)}&mediaId=${encodeURIComponent(meta.id)}&mediaType=${mediaType}`,
    );
    if (response.ok) {
      const data = await response.json();
      state.likeStatus = data?.status === 'liked' || data?.status === 'loved' ? data.status : null;
    }
  } catch {
    // Keep likeStatus out of the result so the saved value stays.
  }
  try {
    const result = await callApiWith(fetchImpl, 'datastoreGet', {
      authKey,
      collection: 'libraryItem',
      ids: [meta.id],
    });
    if (Array.isArray(result)) {
      const item = result.find((entry) => entry?._id === meta.id) || null;
      const itemState = item?.state || {};
      state.saved = Boolean(item && !item.removed);
      state.watched = Boolean(item) && (Number(itemState.timesWatched) > 0 || Number(itemState.flaggedWatched) > 0);
    }
  } catch {
    // Library state could not be checked.
  }
  return state;
}

export async function sendStremioRating(authKey, meta, status, fetchImpl = globalThis.fetch) {
  if (!authKey) throw new Error('Sign in to Stremio first.');
  let response;
  try {
    response = await fetchImpl(`${LIKES_URL}/api/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        authToken: authKey,
        mediaId: meta.id,
        mediaType: meta.type === 'series' ? 'series' : 'movie',
        status: status || null,
      }),
    });
  } catch {
    throw new Error('Could not reach Stremio. Check your connection.');
  }
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok || data?.error) {
    throw new Error(data?.message || data?.error || 'Stremio did not accept the change.');
  }
  return data;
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

export function progressFromStremio(state) {
  const offset = Number(state?.timeOffset) || 0;
  if (offset <= 0) return 0;
  const duration = Number(state?.duration) || 0;
  if (duration <= 0) return 1;
  return Math.min(99, Math.max(1, Math.round((offset / duration) * 100)));
}

// Turns Stremio library items into local "opened" entries. Titles in the
// library, and titles marked as watched, count as opened. Items with a saved
// playback position also carry their watch progress.
export function activityFromStremio(items, catalog = []) {
  const byId = new Map(catalog.map((meta) => [meta.id, meta]));
  const entries = [];
  for (const item of items || []) {
    if (!item || typeof item._id !== 'string' || !item._id.startsWith('tt')) continue;
    const state = item.state || {};
    const timesWatched = Math.max(0, Math.floor(Number(state.timesWatched) || 0));
    if (item.type === 'other') continue;
    const watched = timesWatched > 0 || Number(state.flaggedWatched) > 0 || Boolean(state.lastWatched) || Number(state.timeOffset) > 0;
    if (item.removed && !watched) continue;
    const known = byId.get(item._id);
    const meta = known || {
      id: item._id,
      name: typeof item.name === 'string' && item.name ? item.name : item._id,
      type: item.type === 'series' ? 'series' : 'movie',
      genres: [],
      poster: typeof item.poster === 'string' ? item.poster : '',
    };
    entries.push({
      meta,
      moodId: moodForGenres(genresOf(meta)),
      count: Math.max(1, timesWatched),
      watched,
      seen: timesWatched > 0 || Number(state.flaggedWatched) > 0,
      saved: !item.removed,
      progress: progressFromStremio(state),
      lastWatchedAt: Date.parse(state.lastWatched) || 0,
    });
  }
  return entries;
}
