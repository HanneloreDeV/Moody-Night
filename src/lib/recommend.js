import {
  AVOID_GENRES,
  MOODS,
  MOOD_BY_ID,
  genresOf,
  matchesMood,
  moodFit,
  primaryMood,
  rankMoods,
  timeBoost,
} from './moods.js';
import { listPhrase } from './format.js';

export const MIN_RATING = 6.5;
export const FEATURED_MIN_RATING = 7.0;
const DAY_MS = 86400000;
const FEATURED_SHORTLIST = 8;
const DEFAULT_ROW_SIZE = 8;
const DEFAULT_TOGETHER_LIMIT = 24;

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function dayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daySerial(date = new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
}

export function hashString(input) {
  let hash = 2166136261;
  const text = String(input);
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function jitter(id, salt) {
  return hashString(`${id}|${salt}`) / 4294967295;
}

export function catalogMaxPopularity(titles = []) {
  let max = 1;
  for (const title of titles) {
    const pop = Number(title.popularity) || 0;
    if (pop > max) max = pop;
  }
  return max;
}

export function ratingNorm(rating) {
  const value = Number(rating);
  if (!Number.isFinite(value)) return 0;
  return clamp((value - 6) / 4, 0, 1);
}

export function popularityNorm(popularity, maxPopularity) {
  const pop = Math.max(0, Number(popularity) || 0);
  const max = Math.max(1.0001, Number(maxPopularity) || 1);
  return clamp(Math.log1p(pop) / Math.log1p(max), 0, 1);
}

export function favouriteFit(meta, favouriteGenres = []) {
  if (!favouriteGenres.length) return 0;
  const hits = genresOf(meta).filter((genre) => favouriteGenres.includes(genre)).length;
  if (!hits) return 0;
  return clamp(hits / Math.min(2, favouriteGenres.length), 0, 1);
}

function favouriteGenresOf(profile) {
  return profile?.favouriteGenres || profile?.favoriteGenres || [];
}

function isDismissed(profile, meta) {
  return Boolean(profile?.dismissed?.[meta.id]);
}

function isOpened(profile, meta) {
  return Boolean(profile?.opened?.[meta.id]);
}

function baseFilter(meta, type) {
  if (!meta || !meta.id) return false;
  if (!(Number(meta.rating) >= MIN_RATING)) return false;
  return type === 'all' || !type || meta.type === type;
}

// Genre weights from the titles the person liked or loved on Stremio. A love
// counts more than a like. Titles that share these genres get a lift, so
// recommendations follow taste, not only the favourite genres list.
export function likedGenreWeights(profile, titles) {
  const likes = profile?.likes || {};
  const ids = Object.keys(likes).filter((id) => likes[id]?.status === 'liked' || likes[id]?.status === 'loved');
  if (!ids.length) return {};
  const byId = new Map((Array.isArray(titles) ? titles : []).map((meta) => [meta.id, meta]));
  const weights = {};
  for (const id of ids) {
    const item = byId.get(id);
    if (!item) continue;
    const weight = likes[id].status === 'loved' ? 2 : 1.5;
    for (const genre of genresOf(item)) weights[genre] = (weights[genre] || 0) + weight;
  }
  return weights;
}

function likedFit(meta, weights) {
  let max = 0;
  for (const value of Object.values(weights || {})) if (value > max) max = value;
  if (!max) return 0;
  let score = 0;
  for (const genre of genresOf(meta)) { if (weights[genre]) score += weights[genre] / max; }
  return clamp(score / 2, 0, 1);
}

// Score for a title inside a mood row. It mixes IMDb rating, popularity,
// favourite genres, liked genres and mood fit. A small daily jitter plus a
// discovery bonus keeps the same famous titles from winning every row every day.
export function scoreTitleForMood(meta, mood, profile, maxPopularity, salt, likedWeights = {}) {
  const favs = favouriteGenresOf(profile);
  const pop = popularityNorm(meta.popularity, maxPopularity);
  const score =
    2.3 * ratingNorm(meta.rating) +
    1.2 * pop +
    0.5 * (1 - pop) +
    2.8 * favouriteFit(meta, favs) +
    1.8 * likedFit(meta, likedWeights) +
    1.0 * moodFit(meta, mood) +
    0.9 * jitter(meta.id, salt) -
    (isOpened(profile, meta) ? 1.2 : 0);
  return score;
}

function featuredBaseScore(meta, mood, profile, maxPopularity, likedWeights = {}) {
  const pop = popularityNorm(meta.popularity, maxPopularity);
  return (
    2.8 * ratingNorm(meta.rating) +
    1.3 * pop +
    0.4 * (1 - pop) +
    2.4 * favouriteFit(meta, favouriteGenresOf(profile)) +
    1.5 * likedFit(meta, likedWeights) +
    1.0 * moodFit(meta, mood)
  );
}

export function pickReason(meta, mood, profile, { hour = new Date().getHours() } = {}) {
  const counts = profile?.moodCounts || {};
  const usage = Number(counts[mood.id]) || 0;
  const favs = favouriteGenresOf(profile);
  const shared = genresOf(meta).filter((genre) => favs.includes(genre));

  if (usage > 0) {
    const base = `Picked for you because you often choose ${mood.label} titles`;
    if (shared.length) return `${base} and you like ${listPhrase(shared.slice(0, 2))}.`;
    if (mood.id === 'cosy' && timeBoost('cosy', hour) >= 4.5) return `${base}, and Cosy is high on your list tonight.`;
    return `${base}. It is one of today's best-rated matches.`;
  }
  if (shared.length) {
    return `Picked for you because it matches your favourite genres: ${listPhrase(shared.slice(0, 2))}.`;
  }
  if (mood.id === 'cosy' && timeBoost('cosy', hour) >= 4.5) {
    return 'Picked for you because it is late, and a Cosy title is just right tonight.';
  }
  return `Picked for you because ${mood.label} is a great place to start. It is popular and well rated.`;
}

// The featured title comes from the mood the person picks most. It must not be
// opened or dismissed. The shortlist holds the strongest popular, well-rated
// titles; each local day moves to the next one, so it changes every day.
export function selectFeatured(titles, { profile, mood, type = 'all', date = new Date(), hour } = {}) {
  const currentHour = hour ?? date.getHours();
  const activeMood = mood || primaryMood(profile, currentHour);
  const maxPop = catalogMaxPopularity(titles);
  const likedWeights = likedGenreWeights(profile, titles);
  const candidates = titles
    .filter((meta) =>
      baseFilter(meta, type) &&
      Number(meta.rating) >= FEATURED_MIN_RATING &&
      matchesMood(meta, activeMood) &&
      !isDismissed(profile, meta) &&
      !isOpened(profile, meta))
    .map((meta) => ({ meta, score: featuredBaseScore(meta, activeMood, profile, maxPop, likedWeights) }))
    .sort((a, b) => b.score - a.score || b.meta.rating - a.meta.rating || a.meta.id.localeCompare(b.meta.id));

  if (!candidates.length) return null;

  const shortlist = candidates.slice(0, FEATURED_SHORTLIST);
  const offset = hashString(`${activeMood.id}|${type}`) % shortlist.length;
  const index = (daySerial(date) + offset) % shortlist.length;
  const picked = shortlist[index].meta;

  return {
    meta: picked,
    mood: activeMood,
    reason: pickReason(picked, activeMood, profile, { hour: currentHour }),
    shortlistSize: shortlist.length,
  };
}

export const SORT_OPTIONS = [
  { id: 'recommended', label: 'Recommended' },
  { id: 'rating', label: 'Highest rated' },
  { id: 'popularity', label: 'Most popular' },
  { id: 'newest', label: 'Newest' },
];

export const SEASON_FILTERS = [
  { id: 'any', label: 'Any' },
  { id: 'one', label: '1 season' },
  { id: 'few', label: '2–3 seasons' },
  { id: 'many', label: '4+ seasons' },
];

function compareTitleEntries(a, b, sort) {
  const ma = a.meta;
  const mb = b.meta;
  const ratingDiff = (Number(mb.rating) || 0) - (Number(ma.rating) || 0);
  const popDiff = (Number(mb.popularity) || 0) - (Number(ma.popularity) || 0);
  if (sort === 'rating') return ratingDiff || popDiff || ma.name.localeCompare(mb.name);
  if (sort === 'popularity') return popDiff || ratingDiff || ma.name.localeCompare(mb.name);
  if (sort === 'newest') return (Number(mb.year) || 0) - (Number(ma.year) || 0) || ratingDiff || ma.name.localeCompare(mb.name);
  return b.score - a.score || ratingDiff || ma.id.localeCompare(mb.id);
}

export function matchesSeasons(meta, type, seasons) {
  if (type !== 'series' || !seasons || seasons === 'any') return true;
  const count = Number(meta?.seasonCount);
  if (!Number.isFinite(count) || count <= 0) return false;
  if (seasons === 'one') return count === 1;
  if (seasons === 'few') return count >= 2 && count <= 3;
  if (seasons === 'many') return count >= 4;
  return true;
}

function similarEntries(catalog, meta) {
  const type = meta.type === 'series' ? 'series' : 'movie';
  const genres = new Set(meta.genres || []);
  const maxPop = catalogMaxPopularity(catalog);
  return { type, maxPop, genres };
}

export function selectSimilarTitles(catalog, meta, { limit = 12, dismissed = {}, opened = {} } = {}) {
  if (!meta?.id || !Array.isArray(catalog)) return [];
  const { type, maxPop, genres } = similarEntries(catalog, meta);
  return catalog
    .filter((item) => item && item.id !== meta.id && !dismissed?.[item.id] && !opened?.[item.id]?.watched)
    .map((item) => {
      const itemType = item.type === 'series' ? 'series' : 'movie';
      const shared = (item.genres || []).filter((genre) => genres.has(genre)).length;
      const score = shared * 3 + (Number(item.rating) || 0) / 10 + popularityNorm(item.popularity, maxPop);
      return { item, itemType, shared, score };
    })
    .filter((entry) => entry.itemType === type && entry.shared > 0)
    .sort((a, b) => b.score - a.score || b.shared - a.shared || (Number(b.item.rating) || 0) - (Number(a.item.rating) || 0) || a.item.id.localeCompare(b.item.id))
    .slice(0, limit)
    .map((entry) => entry.item);
}

// The best pick among the titles saved in the Stremio library, scored with the
// same taste signals as the home featured pick.
export function selectSavedFeatured(titles, { profile, hour, dismissed = {} } = {}) {
  const list = (Array.isArray(titles) ? titles : []).filter((meta) => meta?.id && !dismissed?.[meta.id]);
  if (!list.length) return null;
  const mood = primaryMood(profile, hour ?? new Date().getHours());
  const maxPop = catalogMaxPopularity(list);
  const likedWeights = likedGenreWeights(profile, list);
  const rated = list.filter((meta) => Number(meta.rating) > 0);
  const pool = (rated.length ? rated : list)
    .map((meta) => ({
      meta,
      score: rated.length ? featuredBaseScore(meta, mood, profile, maxPop, likedWeights) : 0,
    }))
    .sort((a, b) => b.score - a.score || (Number(b.meta.rating) || 0) - (Number(a.meta.rating) || 0) || a.meta.id.localeCompare(b.meta.id));
  return { meta: pool[0].meta, mood };
}

// "Because you loved these": titles the person liked or loved on Stremio that
// share at least two genres with the title they are looking at, so a single
// broad genre (like Adventure) cannot pull in an unrelated title. Watched is
// not enough. The type must match too.
export function selectSeenSimilarTitles(catalog, likes, meta, { limit = 12 } = {}) {
  if (!meta?.id || !Array.isArray(catalog)) return [];
  const liked = new Set(
    Object.entries(likes || {})
      .filter(([, value]) => value?.status === 'liked' || value?.status === 'loved')
      .map(([id]) => id),
  );
  if (!liked.size) return [];
  const { type, maxPop, genres } = similarEntries(catalog, meta);
  return catalog
    .filter((item) => item && item.id !== meta.id && liked.has(item.id))
    .map((item) => {
      const itemType = item.type === 'series' ? 'series' : 'movie';
      const shared = (item.genres || []).filter((genre) => genres.has(genre)).length;
      const score = shared * 3 + (Number(item.rating) || 0) / 10 + popularityNorm(item.popularity, maxPop);
      return { item, itemType, shared, score };
    })
    .filter((entry) => entry.itemType === type && entry.shared > 1)
    .sort((a, b) => b.shared - a.shared || b.score - a.score || (Number(b.item.rating) || 0) - (Number(a.item.rating) || 0) || a.item.id.localeCompare(b.item.id))
    .slice(0, limit)
    .map((entry) => entry.item);
}

export function selectContinueWatching(catalog, opened, { limit = 8, dismissed = {} } = {}) {
  const byId = new Map((Array.isArray(catalog) ? catalog : []).map((meta) => [meta.id, meta]));
  return Object.entries(opened || {})
    .filter(([id, value]) => value && (Number(value.progress) || 0) > 0 && !dismissed?.[id])
    .sort((a, b) =>
      (Number(b[1].lastWatchedAt) || 0) - (Number(a[1].lastWatchedAt) || 0) ||
      (Number(b[1].lastOpenedAt) || 0) - (Number(a[1].lastOpenedAt) || 0) ||
      a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([id, value]) => {
      const base = byId.get(id) || {
        id,
        name: value.name || id,
        type: value.type === 'series' ? 'series' : 'movie',
        genres: [],
      };
       const poster = base.poster || value.poster || (/^tt\d+$/.test(id) ? `https://images.metahub.space/poster/medium/${id}/img` : '');
      return { ...base, poster, progress: value.progress };
    });
}

export function selectSavedTitles(catalog, saved, { limit = 200 } = {}) {
  const byId = new Map((Array.isArray(catalog) ? catalog : []).map((meta) => [meta.id, meta]));
  return Object.entries(saved || {})
    .slice(0, limit)
    .map(([id, value]) => {
      const base = byId.get(id) || {
        id,
        name: value?.name || id,
        type: value?.type === 'series' ? 'series' : 'movie',
        genres: [],
      };
      const poster = base.poster || value?.poster || (/^tt\d+$/.test(id) ? `https://images.metahub.space/poster/medium/${id}/img` : '');
      return { ...base, poster };
    });
}

export function selectLikedTitles(catalog, likes, { limit = 200 } = {}) {
  const byId = new Map((Array.isArray(catalog) ? catalog : []).map((meta) => [meta.id, meta]));
  return Object.entries(likes || {})
    .filter(([, value]) => value?.status === 'liked' || value?.status === 'loved')
    .slice(0, limit)
    .map(([id, value]) => {
      const base = byId.get(id) || {
        id,
        name: value?.name || id,
        type: value?.type === 'series' ? 'series' : 'movie',
        genres: [],
      };
      const poster = base.poster || value?.poster || (/^tt\d+$/.test(id) ? `https://images.metahub.space/poster/medium/${id}/img` : '');
      return { ...base, poster };
    });
}

// Titles the person has already watched, for a "Watch again" row. Only titles
// that are both saved and watched are shown, so watched titles that are not in
// the saved library stay out of this row.
export function selectWatchedTitles(catalog, opened, { limit = 200, dismissed = {}, saved, profile } = {}) {
  const savedSource = saved !== undefined ? saved : profile?.saved;
  const savedIds = savedSource instanceof Set
    ? savedSource
    : Array.isArray(savedSource)
      ? new Set(savedSource.map((entry) => (typeof entry === 'string' ? entry : entry?.id)).filter(Boolean))
      : new Set(Object.keys(savedSource || {}));
  const byId = new Map((Array.isArray(catalog) ? catalog : []).map((meta) => [meta.id, meta]));
  return Object.entries(opened || {})
    .filter(([id, value]) => value && value.watched && savedIds.has(id) && !dismissed?.[id])
    .sort((a, b) =>
      (Number(b[1].lastWatchedAt) || 0) - (Number(a[1].lastWatchedAt) || 0) ||
      a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([id, value]) => {
      const base = byId.get(id) || {
        id,
        name: value?.name || id,
        type: value?.type === 'series' ? 'series' : 'movie',
        genres: [],
      };
      const poster = base.poster || value?.poster || (/^tt\d+$/.test(id) ? `https://images.metahub.space/poster/medium/${id}/img` : '');
      return { ...base, poster };
    });
}

export const selectWatchAgainTitles = selectWatchedTitles;
export const selectRewatchTitles = selectWatchedTitles;
export const selectWatched = selectWatchedTitles;

// Flat list for the Movies and Series pages: every title that passes the
// filters, with no mood rows. If mood categories are picked, a title must
// match at least one of them, and titles that match all come first.
export function selectBrowseTitles(titles, {
  profile,
  type = 'all',
  date = new Date(),
  hour,
  featuredId,
  moods = [],
  sort = 'recommended',
} = {}) {
  if (!Array.isArray(titles)) return [];
  const currentHour = hour ?? date.getHours();
  const key = dayKey(date);
  const maxPop = catalogMaxPopularity(titles);
  const likedWeights = likedGenreWeights(profile, titles);
  const active = (moods || [])
    .map((mood) => (typeof mood === 'string' ? MOOD_BY_ID[mood] : mood))
    .filter(Boolean);
  // With no category picked, the person's main mood only orders the list.
  // It never removes a title.
  const fallbackMood = active.length ? active[0] : primaryMood(profile, currentHour);
  const salt = `${key}|${active.length ? active.map((mood) => mood.id).join('+') : fallbackMood.id}|${type}|${currentHour}`;
  const skip = new Set(featuredId ? [featuredId] : []);

  const ranked = titles
    .filter((meta) =>
      baseFilter(meta, type) &&
      !isDismissed(profile, meta) &&
      !skip.has(meta.id) &&
      (!active.length || active.some((mood) => matchesMood(meta, mood))))
    .map((meta) => {
      const matched = active.filter((mood) => matchesMood(meta, mood));
      const moodList = matched.length ? matched : [fallbackMood];
      let bestScore = -Infinity;
      for (const mood of moodList) {
        const score = scoreTitleForMood(meta, mood, profile, maxPop, salt, likedWeights);
        if (score > bestScore) bestScore = score;
      }
      return {
        meta,
        matchedCount: matched.length,
        score: sort === 'recommended' ? bestScore + 0.4 * Math.max(0, matched.length - 1) : bestScore,
      };
    });

  ranked.sort((a, b) =>
    (active.length > 1 ? b.matchedCount - a.matchedCount : 0) ||
    compareTitleEntries(a, b, sort));
  // Saved titles that match the filters come first, then unseen titles, and
  // already-watched titles go last.
  const isWatched = (meta) => Boolean(profile?.opened?.[meta?.id]?.watched);
  const isSaved = (meta) => Boolean(profile?.saved?.[meta?.id]);
  const saved = ranked.filter((entry) => isSaved(entry.meta));
  const unwatched = ranked.filter((entry) => !isSaved(entry.meta) && !isWatched(entry.meta));
  const watched = ranked.filter((entry) => !isSaved(entry.meta) && isWatched(entry.meta));
  return [...saved, ...unwatched, ...watched].map((entry) => ({
    ...entry.meta,
    watched: isWatched(entry.meta),
  }));
}

// Builds all mood rows. Ranked moods decide the row order; each row avoids
// titles already placed in a higher row and avoids dismissed titles.
export function selectMoodRows(titles, {
  profile,
  type = 'all',
  date = new Date(),
  hour,
  featuredId,
  perRow = DEFAULT_ROW_SIZE,
  hiddenMoods = [],
  moodId = 'all',
  sort = 'recommended',
} = {}) {
  const currentHour = hour ?? date.getHours();
  const key = dayKey(date);
  const maxPop = catalogMaxPopularity(titles);
  const likedWeights = likedGenreWeights(profile, titles);
  const hiddenSet = new Set(hiddenMoods || []);
  const ranked = rankMoods(profile, currentHour).filter((mood) => {
    if (moodId && moodId !== 'all') return mood.id === moodId;
    return !hiddenSet.has(mood.id);
  });
  const used = new Set(featuredId ? [featuredId] : []);
  const rows = [];

  ranked.forEach((mood, rowIndex) => {
    const salt = `${key}|${mood.id}|${type}|${rowIndex}`;
    const rankedTitles = titles
      .filter((meta) =>
        baseFilter(meta, type) &&
        matchesMood(meta, mood) &&
        !isDismissed(profile, meta))
      .map((meta) => ({ meta, score: scoreTitleForMood(meta, mood, profile, maxPop, salt, likedWeights) }))
      .sort((a, b) => compareTitleEntries(a, b, sort));

    const picks = [];
    const typeCounts = {};
    const maxPerType = type === 'all' || !type ? Math.ceil(perRow / 2) : perRow;
    for (const entry of rankedTitles) {
      if (picks.length >= perRow) break;
      if (used.has(entry.meta.id)) continue;
      const itemType = entry.meta.type === 'series' ? 'series' : 'movie';
      if ((typeCounts[itemType] || 0) >= maxPerType) continue;
      picks.push(entry.meta);
      used.add(entry.meta.id);
      typeCounts[itemType] = (typeCounts[itemType] || 0) + 1;
    }
    // Fill any remaining slots if one type ran out.
    if (picks.length < perRow) {
      for (const entry of rankedTitles) {
        if (picks.length >= perRow) break;
        if (used.has(entry.meta.id)) continue;
        picks.push(entry.meta);
        used.add(entry.meta.id);
      }
    }

    if (picks.length) rows.push({ mood, items: picks });
  });

  return rows;
}

// Multi-select category rows for Movies and Series. Titles that match every
// selected mood come first; titles that match only some of them come next.
export function selectMultiMoodRows(titles, {
  profile,
  type = 'all',
  date = new Date(),
  hour,
  featuredId,
  moods = [],
  perRow = DEFAULT_ROW_SIZE,
  sort = 'recommended',
} = {}) {
  const active = moods
    .map((mood) => (typeof mood === 'string' ? MOOD_BY_ID[mood] : mood))
    .filter(Boolean);
  if (active.length < 2) return [];

  const currentHour = hour ?? date.getHours();
  const key = dayKey(date);
  const maxPop = catalogMaxPopularity(titles);
  const likedWeights = likedGenreWeights(profile, titles);
  const salt = `${key}|${active.map((mood) => mood.id).join('+')}|${type}|${currentHour}`;
  const used = new Set(featuredId ? [featuredId] : []);

  const ranked = titles
    .filter((meta) => baseFilter(meta, type) && !isDismissed(profile, meta) && active.some((mood) => matchesMood(meta, mood)))
    .map((meta) => {
      const matched = active.filter((mood) => matchesMood(meta, mood));
      let best = matched[0];
      let bestScore = scoreTitleForMood(meta, best, profile, maxPop, salt, likedWeights);
      for (const mood of matched.slice(1)) {
        const score = scoreTitleForMood(meta, mood, profile, maxPop, salt, likedWeights);
        if (score > bestScore) {
          best = mood;
          bestScore = score;
        }
      }
      return {
        meta,
        matched,
        best,
        score: bestScore + 0.4 * (matched.length - 1),
      };
    })
    .sort((a, b) => compareTitleEntries(a, b, sort));

  const allMatches = [];
  const someMatches = [];
  const moodById = new Map();

  for (const entry of ranked) {
    if (used.has(entry.meta.id)) continue;
    if (entry.matched.length !== active.length) continue;
    if (allMatches.length >= perRow) break;
    allMatches.push(entry);
    used.add(entry.meta.id);
    moodById.set(entry.meta.id, entry.best.id);
  }

  for (const entry of ranked) {
    if (used.has(entry.meta.id)) continue;
    if (entry.matched.length === active.length) continue;
    if (someMatches.length >= perRow) break;
    someMatches.push(entry);
    used.add(entry.meta.id);
    moodById.set(entry.meta.id, entry.best.id);
  }

  const names = active.map((mood) => mood.label);
  const bothTitle = active.length === 2
    ? `Matches both: ${names[0]} + ${names[1]}`
    : `Matches all: ${names.join(' + ')}`;
  const someTitle = active.length === 2
    ? `Matches one: ${names[0]} or ${names[1]}`
    : `Matches some: ${names.join(' + ')}`;
  const moodIdFor = (meta) => moodById.get(meta.id) || active[0].id;

  const rows = [];
  if (allMatches.length) {
    rows.push({ mood: { id: 'both', label: 'Both', rowTitle: bothTitle }, items: allMatches.map((entry) => entry.meta), moodIdFor });
  }
  if (someMatches.length) {
    rows.push({ mood: { id: 'one', label: 'One', rowTitle: someTitle }, items: someMatches.map((entry) => entry.meta), moodIdFor });
  }
  return rows;
}

export const LENGTH_FILTERS = {
  movie: [
    { id: 'any', label: 'Any' },
    { id: 'under100', label: 'Under 100 mins' },
    { id: 'under120', label: 'Under 2 hours' },
    { id: 'over120', label: 'Over 2 hours' },
  ],
  series: [
    { id: 'any', label: 'Any' },
    { id: 'short', label: 'Short, under 40 min' },
    { id: 'long', label: 'Long, over 40 min' },
  ],
};

export function matchesLength(meta, type, length) {
  if (!length || length === 'any') return true;
  const runtime = Number(meta.runtimeMinutes);
  if (!Number.isFinite(runtime) || runtime <= 0) return false;
  if (type === 'series') {
    if (length === 'short') return runtime < 40;
    if (length === 'long') return runtime > 40;
    return true;
  }
  if (length === 'short' || length === 'under100') return runtime < 100;
  if (length === 'under120') return runtime < 120;
  if (length === 'long' || length === 'over120') return runtime > 120;
  return true;
}

// Watch together filters out titles the person already watched or dismissed.
// Saved titles that match both moods are shown first. Inside each group,
// titles are ordered by a fixed mix of IMDb rating and Stremio popularity.
export function buildTogetherPicks(titles, {
  type = 'movie',
  youMood,
  themMood,
  length = 'any',
  avoid = [],
  limit = DEFAULT_TOGETHER_LIMIT,
  sort = 'recommended',
  profile,
  dismissed,
  opened,
  saved,
} = {}) {
  const dismissedSource = dismissed !== undefined ? dismissed : profile?.dismissed;
  const openedSource = opened !== undefined ? opened : profile?.opened;
  const savedSource = saved !== undefined ? saved : profile?.saved;

  const dismissedIds = dismissedSource instanceof Set
    ? dismissedSource
    : Array.isArray(dismissedSource)
      ? new Set(dismissedSource.map((entry) => (typeof entry === 'string' ? entry : entry?.id)).filter(Boolean))
      : new Set(Object.keys(dismissedSource || {}));
  const watchedIds = openedSource instanceof Set
    ? openedSource
    : Array.isArray(openedSource)
      ? new Set(openedSource.map((entry) => (typeof entry === 'string' ? entry : entry?.id)).filter(Boolean))
      : new Set(Object.entries(openedSource || {}).filter(([, value]) => value?.watched).map(([id]) => id));
  const savedIds = savedSource instanceof Set
    ? savedSource
    : Array.isArray(savedSource)
      ? new Set(savedSource.map((entry) => (typeof entry === 'string' ? entry : entry?.id)).filter(Boolean))
      : new Set(Object.keys(savedSource || {}));
  const you = typeof youMood === 'string' ? MOOD_BY_ID[youMood] : youMood;
  const them = typeof themMood === 'string' ? MOOD_BY_ID[themMood] : themMood;
  if (!you || !them) return [];

  // Watch together uses the core genres of a mood (weight 2 or more), so a
  // title must be a strong match for both moods. Secondary genres alone cannot
  // pull in a title that only loosely fits.
  const coreMatch = (meta, mood) =>
    genresOf(meta).some((genre) => (mood?.genres?.[genre] || 0) >= 2);

  const maxPop = catalogMaxPopularity(titles);
  const avoidSet = new Set(
    (avoid || []).map((genre) => AVOID_GENRES.find((entry) => entry.id === genre || entry.label === genre)?.id || genre),
  );
  const favs = favouriteGenresOf(profile);
  const likedWeights = likedGenreWeights(profile, titles);

  return titles
    .filter((meta) => {
      if (!baseFilter(meta, type)) return false;
      if (dismissedIds.has(meta.id)) return false;
      if (watchedIds.has(meta.id)) return false;
      if (genresOf(meta).some((genre) => avoidSet.has(genre))) return false;
      if (!matchesLength(meta, type, length)) return false;
      // Only titles that match both moods are shown.
      return coreMatch(meta, you) && coreMatch(meta, them);
    })
    .map((meta) => {
      const youMatch = coreMatch(meta, you);
      const themMatch = coreMatch(meta, them);
      const matchCount = Number(youMatch) + Number(themMatch);
      const score =
        0.55 * ratingNorm(meta.rating) +
        0.45 * popularityNorm(meta.popularity, maxPop) +
        1.0 * favouriteFit(meta, favs) +
        0.8 * likedFit(meta, likedWeights) -
        (isOpened(profile, meta) ? 0.6 : 0);
      return { ...meta, youMatch, themMatch, matchCount, togetherScore: score };
    })
    .sort((a, b) => {
      const savedDiff = (savedIds.has(b.id) ? 0 : 1) - (savedIds.has(a.id) ? 0 : 1);
      if (savedDiff) return savedDiff;
      if (sort === 'rating') return (Number(b.rating) || 0) - (Number(a.rating) || 0) || (Number(b.popularity) || 0) - (Number(a.popularity) || 0) || a.id.localeCompare(b.id);
      if (sort === 'popularity') return (Number(b.popularity) || 0) - (Number(a.popularity) || 0) || (Number(b.rating) || 0) - (Number(a.rating) || 0) || a.id.localeCompare(b.id);
      if (sort === 'newest') return (Number(b.year) || 0) - (Number(a.year) || 0) || (Number(b.rating) || 0) - (Number(a.rating) || 0) || a.id.localeCompare(b.id);
      return b.matchCount - a.matchCount || b.togetherScore - a.togetherScore || (Number(b.rating) || 0) - (Number(a.rating) || 0) || (Number(b.popularity) || 0) - (Number(a.popularity) || 0) || a.id.localeCompare(b.id);
    })
    .slice(0, limit);
}

export { MOODS, MOOD_BY_ID };
