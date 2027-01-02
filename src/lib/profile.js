import { GENRES, MAX_FAVOURITE_GENRES, MOODS } from './moods.js';

export const PROFILE_KEY = 'moodlight.profile.v1';
const MOOD_IDS = new Set(MOODS.map((mood) => mood.id));
const GENRE_SET = new Set(GENRES);

export function defaultProfile(now = Date.now()) {
  return {
    version: 1,
    onboarded: false,
    favoriteGenres: [],
    hiddenMoods: [],
    moodCounts: {},
    importedMoodCounts: {},
    opened: {},
    dismissed: {},
    likes: {},
    saved: {},
    createdAt: now,
    updatedAt: now,
  };
}

function plainObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

export function sanitizeGenres(genres) {
  if (!Array.isArray(genres)) return [];
  const seen = new Set();
  const out = [];
  for (const genre of genres) {
    if (typeof genre !== 'string' || !GENRE_SET.has(genre) || seen.has(genre)) continue;
    seen.add(genre);
    out.push(genre);
    if (out.length >= MAX_FAVOURITE_GENRES) break;
  }
  return out;
}

export function sanitizeHiddenMoods(moods) {
  if (!Array.isArray(moods)) return [];
  const out = [];
  for (const id of moods) {
    if (typeof id === 'string' && MOOD_IDS.has(id) && !out.includes(id)) out.push(id);
  }
  return out;
}

export function sanitizeProfile(raw) {
  const base = defaultProfile();
  if (!raw || typeof raw !== 'object') return base;

  const moodCounts = {};
  for (const [id, count] of Object.entries(plainObject(raw.moodCounts))) {
    if (MOOD_IDS.has(id) && Number.isFinite(Number(count)) && Number(count) > 0) {
      moodCounts[id] = Math.floor(Number(count));
    }
  }

  const importedMoodCounts = {};
  for (const [id, count] of Object.entries(plainObject(raw.importedMoodCounts))) {
    if (MOOD_IDS.has(id) && Number.isFinite(Number(count)) && Number(count) > 0) {
      importedMoodCounts[id] = Math.floor(Number(count));
    }
  }

  const opened = {};
  for (const [id, value] of Object.entries(plainObject(raw.opened))) {
    if (!id.startsWith('tt') || !value || typeof value !== 'object') continue;
    opened[id] = {
      count: Math.max(1, Math.floor(Number(value.count) || 1)),
      firstOpenedAt: Number(value.firstOpenedAt) || Number(value.lastOpenedAt) || Date.now(),
      lastOpenedAt: Number(value.lastOpenedAt) || Date.now(),
      name: typeof value.name === 'string' ? value.name : '',
      type: value.type === 'series' ? 'series' : 'movie',
      imported: Boolean(value.imported),
      watched: Boolean(value.watched),
      progress: Math.min(100, Math.max(0, Math.floor(Number(value.progress) || 0))),
      poster: typeof value.poster === 'string' ? value.poster : '',
      lastWatchedAt: Number(value.lastWatchedAt) || 0,
    };
  }

  const dismissed = {};
  for (const [id, value] of Object.entries(plainObject(raw.dismissed))) {
    if (!id.startsWith('tt') || !value || typeof value !== 'object') continue;
    dismissed[id] = {
      at: Number(value.at) || Date.now(),
      name: typeof value.name === 'string' ? value.name : '',
      type: value.type === 'series' ? 'series' : 'movie',
    };
  }

  const likes = {};
  for (const [id, value] of Object.entries(plainObject(raw.likes))) {
    if (!id.startsWith('tt') || !value || typeof value !== 'object') continue;
    if (value.status !== 'liked' && value.status !== 'loved') continue;
    likes[id] = {
      status: value.status,
      type: value.type === 'series' ? 'series' : 'movie',
      name: typeof value.name === 'string' ? value.name : '',
      poster: typeof value.poster === 'string' ? value.poster : '',
    };
  }

  const saved = {};
  for (const [id, value] of Object.entries(plainObject(raw.saved))) {
    if (!id.startsWith('tt') || !value || typeof value !== 'object') continue;
    saved[id] = {
      type: value.type === 'series' ? 'series' : 'movie',
      name: typeof value.name === 'string' ? value.name : '',
      poster: typeof value.poster === 'string' ? value.poster : '',
    };
  }

  return {
    ...base,
    onboarded: Boolean(raw.onboarded),
    favoriteGenres: sanitizeGenres(raw.favoriteGenres || raw.favouriteGenres),
    hiddenMoods: sanitizeHiddenMoods(raw.hiddenMoods),
    moodCounts,
    importedMoodCounts,
    opened,
    dismissed,
    likes,
    saved,
    createdAt: Number(raw.createdAt) || base.createdAt,
    updatedAt: Number(raw.updatedAt) || base.updatedAt,
  };
}

export function loadProfile(storage) {
  try {
    const store = storage || globalThis.localStorage;
    const raw = store?.getItem(PROFILE_KEY);
    if (!raw) return defaultProfile();
    return sanitizeProfile(JSON.parse(raw));
  } catch {
    return defaultProfile();
  }
}

export function saveProfile(profile, storage) {
  try {
    const store = storage || globalThis.localStorage;
    store?.setItem(PROFILE_KEY, JSON.stringify(profile));
    return true;
  } catch {
    return false;
  }
}

export function recordOpen(profile, meta, moodId, now = Date.now()) {
  const next = {
    ...profile,
    moodCounts: { ...profile.moodCounts },
    opened: { ...profile.opened },
    updatedAt: now,
  };
  if (moodId && MOOD_IDS.has(moodId)) {
    next.moodCounts[moodId] = (Number(next.moodCounts[moodId]) || 0) + 1;
  }
  const previous = next.opened[meta.id];
  next.opened[meta.id] = {
    count: (previous?.count || 0) + 1,
    firstOpenedAt: previous?.firstOpenedAt || now,
    lastOpenedAt: now,
    name: meta.name,
    type: meta.type,
    imported: previous?.imported || false,
    watched: previous?.watched || false,
    progress: previous?.progress || 0,
    poster: meta.poster || previous?.poster || '',
    lastWatchedAt: previous?.lastWatchedAt || 0,
  };
  return next;
}

export function recordDismiss(profile, meta, now = Date.now()) {
  return {
    ...profile,
    dismissed: {
      ...profile.dismissed,
      [meta.id]: { at: now, name: meta.name, type: meta.type },
    },
    updatedAt: now,
  };
}

export function undoDismiss(profile, metaId, now = Date.now()) {
  if (!profile.dismissed[metaId]) return profile;
  const dismissed = { ...profile.dismissed };
  delete dismissed[metaId];
  return { ...profile, dismissed, updatedAt: now };
}

export function setFavoriteGenres(profile, genres, now = Date.now()) {
  return {
    ...profile,
    favoriteGenres: sanitizeGenres(genres),
    updatedAt: now,
  };
}

export function setHiddenMoods(profile, moods, now = Date.now()) {
  return {
    ...profile,
    hiddenMoods: sanitizeHiddenMoods(moods),
    updatedAt: now,
  };
}

export function importStremioActivity(profile, entries, now = Date.now()) {
  const next = {
    ...profile,
    moodCounts: { ...profile.moodCounts },
    importedMoodCounts: { ...(profile.importedMoodCounts || {}) },
    opened: { ...profile.opened },
    saved: {},
    updatedAt: now,
  };
  for (const entry of entries || []) {
    const meta = entry?.meta;
    if (!meta?.id || !String(meta.id).startsWith('tt')) continue;
    if (entry.saved) {
      next.saved[meta.id] = {
        type: meta.type === 'series' ? 'series' : 'movie',
        name: meta.name || '',
        poster: meta.poster || '',
      };
    }
    const previous = next.opened[meta.id];
    const count = Math.max(1, Math.floor(Number(entry.count) || 1));
    if (entry.moodId && MOOD_IDS.has(entry.moodId) && !previous?.imported) {
      next.moodCounts[entry.moodId] = (Number(next.moodCounts[entry.moodId]) || 0) + 1;
      next.importedMoodCounts[entry.moodId] = (Number(next.importedMoodCounts[entry.moodId]) || 0) + 1;
    }
    next.opened[meta.id] = {
      count: Math.max(previous?.count || 0, count),
      firstOpenedAt: previous?.firstOpenedAt || now,
      lastOpenedAt: previous?.lastOpenedAt || now,
      name: meta.name || previous?.name || '',
      type: meta.type === 'series' ? 'series' : 'movie',
      imported: true,
      watched: Boolean(entry.seen),
      progress: Math.min(100, Math.max(0, Math.floor(Number(entry.progress) || 0))),
      poster: meta.poster || previous?.poster || '',
      lastWatchedAt: Number(entry.lastWatchedAt) || previous?.lastWatchedAt || 0,
    };
  }
  return next;
}

export function importStremioLikes(profile, entries, now = Date.now()) {
  const likes = {};
  for (const entry of entries || []) {
    const id = entry?.id;
    if (typeof id !== 'string' || !id.startsWith('tt')) continue;
    if (entry.status !== 'liked' && entry.status !== 'loved') continue;
    likes[id] = {
      status: entry.status,
      type: entry.type === 'series' ? 'series' : 'movie',
      name: typeof entry.name === 'string' ? entry.name : '',
      poster: typeof entry.poster === 'string' ? entry.poster : '',
    };
  }
  return { ...profile, likes, updatedAt: now };
}

export function setWatchedStatus(profile, meta, watched, now = Date.now()) {
  const opened = { ...(profile.opened || {}) };
  const previous = opened[meta.id];
  opened[meta.id] = {
    count: watched ? Math.max(1, previous?.count || 1) : 0,
    firstOpenedAt: previous?.firstOpenedAt || now,
    lastOpenedAt: previous?.lastOpenedAt || now,
    name: meta.name || previous?.name || '',
    type: meta.type === 'series' ? 'series' : 'movie',
    imported: previous?.imported ?? true,
    watched,
    progress: 0,
    poster: meta.poster || previous?.poster || '',
    lastWatchedAt: watched ? now : previous?.lastWatchedAt || 0,
  };
  return { ...profile, opened, updatedAt: now };
}

export function mergeTitleState(profile, meta, state = {}, now = Date.now()) {
  if (!meta?.id) return profile;
  let next = profile;
  if ('saved' in state) next = setSavedStatus(next, meta, Boolean(state.saved), now);
  if ('likeStatus' in state) {
    const status = state.likeStatus === 'liked' || state.likeStatus === 'loved' ? state.likeStatus : null;
    next = setLikeStatus(next, meta, status, now);
  }
  if ('watched' in state) {
    const previous = next.opened?.[meta.id];
    const watched = Boolean(state.watched);
    if (Boolean(previous?.watched) !== watched) {
      next = {
        ...next,
        opened: {
          ...(next.opened || {}),
          [meta.id]: {
            count: previous?.count ?? (watched ? 1 : 0),
            firstOpenedAt: previous?.firstOpenedAt || now,
            lastOpenedAt: previous?.lastOpenedAt || now,
            name: meta.name || previous?.name || '',
            type: meta.type === 'series' ? 'series' : 'movie',
            imported: previous?.imported ?? true,
            watched,
            progress: watched ? 0 : (previous?.progress || 0),
            poster: meta.poster || previous?.poster || '',
            lastWatchedAt: previous?.lastWatchedAt || (watched ? now : 0),
          },
        },
        updatedAt: now,
      };
    }
  }
  return next;
}

export function setSavedStatus(profile, meta, saved, now = Date.now()) {
  const next = { ...(profile.saved || {}) };
  if (saved) {
    next[meta.id] = {
      type: meta.type === 'series' ? 'series' : 'movie',
      name: typeof meta.name === 'string' ? meta.name : '',
      poster: typeof meta.poster === 'string' ? meta.poster : '',
    };
  } else {
    delete next[meta.id];
  }
  return { ...profile, saved: next, updatedAt: now };
}

export function setLikeStatus(profile, meta, status, now = Date.now()) {
  const likes = { ...(profile.likes || {}) };
  if (status === 'liked' || status === 'loved') {
    likes[meta.id] = {
      status,
      type: meta.type === 'series' ? 'series' : 'movie',
      name: typeof meta.name === 'string' ? meta.name : '',
      poster: typeof meta.poster === 'string' ? meta.poster : '',
    };
  } else {
    delete likes[meta.id];
  }
  return { ...profile, likes, updatedAt: now };
}

export function completeOnboarding(profile, genres, now = Date.now()) {
  return {
    ...setFavoriteGenres(profile, genres, now),
    onboarded: true,
  };
}

export function clearHistory(profile, now = Date.now()) {
  const importedMoodCounts = { ...(profile.importedMoodCounts || {}) };
  const importedOpened = {};
  for (const [id, value] of Object.entries(profile.opened || {})) {
    if (value?.imported) importedOpened[id] = value;
  }
  return {
    ...profile,
    moodCounts: importedMoodCounts,
    importedMoodCounts,
    opened: importedOpened,
    updatedAt: now,
  };
}

export function removeStremioActivity(profile, now = Date.now()) {
  const importedMoodCounts = profile.importedMoodCounts || {};
  const moodCounts = { ...(profile.moodCounts || {}) };
  for (const [id, count] of Object.entries(importedMoodCounts)) {
    const next = Math.max(0, (Number(moodCounts[id]) || 0) - (Number(count) || 0));
    if (next > 0) moodCounts[id] = next;
    else delete moodCounts[id];
  }
  const opened = {};
  for (const [id, value] of Object.entries(profile.opened || {})) {
    if (!value?.imported) opened[id] = value;
  }
  return {
    ...profile,
    moodCounts,
    importedMoodCounts: {},
    opened,
    updatedAt: now,
  };
}

export function clearDismissed(profile, now = Date.now()) {
  return {
    ...profile,
    dismissed: {},
    updatedAt: now,
  };
}
