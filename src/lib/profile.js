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
    opened: {},
    dismissed: {},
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

  return {
    ...base,
    onboarded: Boolean(raw.onboarded),
    favoriteGenres: sanitizeGenres(raw.favoriteGenres || raw.favouriteGenres),
    hiddenMoods: sanitizeHiddenMoods(raw.hiddenMoods),
    moodCounts,
    opened,
    dismissed,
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
    opened: { ...profile.opened },
    updatedAt: now,
  };
  for (const entry of entries || []) {
    const meta = entry?.meta;
    if (!meta?.id || !String(meta.id).startsWith('tt')) continue;
    const previous = next.opened[meta.id];
    const count = Math.max(1, Math.floor(Number(entry.count) || 1));
    if (entry.moodId && MOOD_IDS.has(entry.moodId) && !previous?.imported) {
      next.moodCounts[entry.moodId] = (Number(next.moodCounts[entry.moodId]) || 0) + 1;
    }
    next.opened[meta.id] = {
      count: Math.max(previous?.count || 0, count),
      firstOpenedAt: previous?.firstOpenedAt || now,
      lastOpenedAt: previous?.lastOpenedAt || now,
      name: meta.name || previous?.name || '',
      type: meta.type === 'series' ? 'series' : 'movie',
      imported: true,
    };
  }
  return next;
}

export function completeOnboarding(profile, genres, now = Date.now()) {
  return {
    ...setFavoriteGenres(profile, genres, now),
    onboarded: true,
  };
}

export function clearHistory(profile, now = Date.now()) {
  return {
    ...profile,
    moodCounts: {},
    opened: {},
    dismissed: {},
    updatedAt: now,
  };
}
