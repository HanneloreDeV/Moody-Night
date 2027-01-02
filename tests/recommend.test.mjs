import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  LENGTH_FILTERS,
  SEASON_FILTERS,
  SORT_OPTIONS,
  buildTogetherPicks,
  catalogMaxPopularity,
  matchesLength,
  matchesSeasons,
  dayKey,
  selectBrowseTitles,
  selectContinueWatching,
  selectFeatured,
  selectMoodRows,
  selectSavedTitles,
  selectMultiMoodRows,
  selectSeenSimilarTitles,
  selectSimilarTitles,
  scoreTitleForMood,
} from '../src/lib/recommend.js';
import { MOODS, primaryMood, rankMoods, timeBoost } from '../src/lib/moods.js';
import {
  clearHistory,
  completeOnboarding,
  defaultProfile,
  importStremioActivity,
  importStremioLikes,
  loadProfile,
  recordDismiss,
  recordOpen,
  sanitizeProfile,
  saveProfile,
  setFavoriteGenres,
  setHiddenMoods,
  setLikeStatus,
  setSavedStatus,
  undoDismiss,
} from '../src/lib/profile.js';
import { stremioAppUrl, stremioUrl } from '../src/lib/format.js';
import { activityFromStremio, moodForGenres } from '../src/lib/stremio.js';

const seed = JSON.parse(fs.readFileSync(new URL('../src/data/seedCatalog.json', import.meta.url), 'utf8')).items;
const baseProfile = (overrides = {}) => ({
  ...defaultProfile(1000),
  onboarded: true,
  favoriteGenres: [],
  moodCounts: {},
  opened: {},
  dismissed: {},
  ...overrides,
});

const synthetic = [
  { id: 'tt1000001', type: 'movie', name: 'Both low', rating: 7.0, popularity: 1, genres: ['Comedy', 'Thriller'], runtimeMinutes: 90, year: '2020' },
  { id: 'tt1000002', type: 'movie', name: 'Both high', rating: 8.8, popularity: 100, genres: ['Comedy', 'Thriller'], runtimeMinutes: 130, year: '2021' },
  { id: 'tt1000003', type: 'movie', name: 'Only cosy', rating: 9.5, popularity: 1000, genres: ['Family'], runtimeMinutes: 95, year: '2022' },
  { id: 'tt1000004', type: 'movie', name: 'Both mid', rating: 8.0, popularity: 20, genres: ['Comedy', 'Action'], runtimeMinutes: 85, year: '2023' },
  { id: 'tt1000005', type: 'movie', name: 'Neither mood', rating: 9.0, popularity: 500, genres: ['Horror'], runtimeMinutes: 100, year: '2020' },
  { id: 'tt1000006', type: 'series', name: 'Series both', rating: 8.5, popularity: 50, genres: ['Comedy', 'Thriller'], runtimeMinutes: 60, year: '2024' },
];

test('seed catalog is built from Stremio titles with ratings and usable links', () => {
  assert.ok(seed.length > 500, 'expected a wide starter catalog');
  assert.ok(seed.some((item) => item.type === 'movie'));
  assert.ok(seed.some((item) => item.type === 'series'));
  for (const item of seed) {
    assert.match(item.id, /^tt\d+$/);
    assert.ok(item.rating >= 6.5, `${item.name} should be rated`);
    assert.ok(item.genres.length > 0);
    assert.match(item.poster, /^https:\/\/(images|live)\.metahub\.space\//);
    assert.equal(stremioUrl(item), `https://web.stremio.com/#/metadetails/${item.type}/${item.id}`);
  }
});

test('featured pick comes from the most-used mood and is popular and well rated', () => {
  const profile = baseProfile({ moodCounts: { escape: 4, laugh: 2, cosy: 1 }, favoriteGenres: ['Comedy'] });
  const date = new Date(2026, 11, 31, 20, 0);
  const featured = selectFeatured(seed, { profile, date });

  assert.equal(primaryMood(profile, date.getHours()).id, 'escape');
  assert.equal(featured.mood.id, 'escape');
  assert.ok(['movie', 'series'].includes(featured.meta.type));
  assert.ok(featured.meta.rating >= 7.0);
  assert.ok(featured.meta.genres.some((genre) => genre in MOODS.find((mood) => mood.id === 'escape').genres));
  assert.match(featured.reason, /^Picked for you because you often choose Escape titles/);
});

test('featured pick skips opened and dismissed titles', () => {
  const profile = baseProfile({ moodCounts: { laugh: 3 } });
  const date = new Date(2026, 11, 31, 15, 0);
  const first = selectFeatured(seed, { profile, date });

  const opened = recordOpen(profile, first.meta, 'laugh', 2000);
  const afterOpen = selectFeatured(seed, { profile: opened, date });
  assert.notEqual(afterOpen.meta.id, first.meta.id);
  assert.equal(afterOpen.meta.id in opened.opened, false);

  const dismissedProfile = recordDismiss(profile, first.meta, 2000);
  const afterDismiss = selectFeatured(seed, { profile: dismissedProfile, date });
  assert.notEqual(afterDismiss.meta.id, first.meta.id);
  assert.equal(afterDismiss.meta.id in dismissedProfile.dismissed, false);
});

test('featured pick changes on each new day', () => {
  const profile = baseProfile({ moodCounts: { cosy: 2 } });
  let previous = null;
  for (let day = 1; day <= 8; day += 1) {
    const featured = selectFeatured(seed, { profile, date: new Date(2026, 11, day, 15, 0) });
    assert.ok(featured);
    if (previous) assert.notEqual(featured.meta.id, previous.id, `day ${day} should not repeat the day before`);
    previous = featured.meta;
  }
});

test('featured and rows follow the Movies and Series tabs', () => {
  const profile = baseProfile({ moodCounts: { laugh: 2 } });
  const date = new Date(2026, 11, 31, 15, 0);

  const movieFeatured = selectFeatured(seed, { profile, date, type: 'movie' });
  const seriesFeatured = selectFeatured(seed, { profile, date, type: 'series' });
  assert.equal(movieFeatured.meta.type, 'movie');
  assert.equal(seriesFeatured.meta.type, 'series');
  assert.notEqual(movieFeatured.meta.id, seriesFeatured.meta.id);

  const movieRows = selectMoodRows(seed, { profile, date, type: 'movie', featuredId: movieFeatured.meta.id });
  const seriesRows = selectMoodRows(seed, { profile, date, type: 'series', featuredId: seriesFeatured.meta.id });
  assert.equal(movieRows.length, 8);
  assert.equal(seriesRows.length, 8);
  assert.ok(movieRows.every((row) => row.items.every((item) => item.type === 'movie')));
  assert.ok(seriesRows.every((row) => row.items.every((item) => item.type === 'series')));
});

test('most-used moods move to the top of the rows', () => {
  const profile = baseProfile({ moodCounts: { escape: 4, laugh: 2 } });
  const rows = selectMoodRows(seed, { profile, type: 'movie', date: new Date(2026, 11, 31, 14, 0), hour: 14 });
  assert.equal(rows[0].mood.id, 'escape');
  assert.equal(rows[1].mood.id, 'laugh');
  assert.match(rows[0].mood.label, /Escape/);
});

test('cosy rises late in the evening', () => {
  assert.equal(timeBoost('cosy', 14), 0);
  assert.equal(timeBoost('cosy', 19), 1.5);
  assert.equal(timeBoost('cosy', 22), 4.5);
  assert.equal(timeBoost('cosy', 0), 4.5);
  assert.equal(timeBoost('laugh', 22), 0);

  const profile = baseProfile({ moodCounts: { cosy: 1, laugh: 1 } });
  assert.equal(rankMoods(profile, 14)[0].id, 'laugh');
  assert.equal(rankMoods(profile, 22)[0].id, 'cosy');
  assert.equal(rankMoods(baseProfile(), 22)[0].id, 'cosy');
});

test('favourite genres lift matching titles in a mood row', () => {
  const profile = baseProfile({ favoriteGenres: ['Comedy'] });
  const maxPop = catalogMaxPopularity(synthetic);
  const comedy = synthetic[0];
  const actionOnly = { ...synthetic[3], id: 'tt1000099', genres: ['Action'] };
  const mood = MOODS.find((item) => item.id === 'laugh');
  const salt = 'same-day-salt';

  const comedyScore = scoreTitleForMood({ ...comedy, genres: ['Comedy'] }, mood, profile, maxPop, salt);
  const actionScore = scoreTitleForMood(actionOnly, mood, profile, maxPop, salt);
  assert.ok(comedyScore > actionScore);

  const plainProfile = baseProfile();
  const withFav = scoreTitleForMood({ ...comedy, genres: ['Comedy'] }, mood, profile, maxPop, salt);
  const withoutFav = scoreTitleForMood({ ...comedy, genres: ['Comedy'] }, mood, plainProfile, maxPop, salt);
  assert.ok(withFav > withoutFav);
});

test('mood rows avoid dismissed titles, repeats across rows and the featured title', () => {
  const dismissedMeta = seed.find((item) => item.genres.includes('Comedy') && item.rating >= 7);
  const profile = baseProfile({ dismissed: { [dismissedMeta.id]: { at: 1, name: dismissedMeta.name, type: dismissedMeta.type } } });
  const date = new Date(2026, 11, 31, 15, 0);
  const featured = selectFeatured(seed, { profile, date });
  const rows = selectMoodRows(seed, { profile, date, featuredId: featured.meta.id });

  const allIds = rows.flatMap((row) => row.items.map((item) => item.id));
  assert.equal(allIds.length, new Set(allIds).size, 'titles should not repeat between mood rows');
  assert.equal(allIds.includes(featured.meta.id), false, 'featured title should not repeat in a row');
  assert.equal(allIds.includes(dismissedMeta.id), false, 'dismissed title should stay hidden');
  assert.ok(rows.every((row) => row.items.length >= 6));
});

test('Watch together shows only both-mood matches, rated by rating and popularity', () => {
  const picks = buildTogetherPicks(synthetic, { type: 'movie', youMood: 'cosy', themMood: 'thrills' });
  assert.deepEqual(picks.map((pick) => pick.id), ['tt1000002', 'tt1000004', 'tt1000001']);
  assert.ok(picks.every((pick) => pick.matchCount === 2));
  assert.equal(picks.some((pick) => pick.id === 'tt1000005'), false, 'titles matching neither mood are left out');
  assert.equal(picks.some((pick) => pick.id === 'tt1000003'), false, 'titles matching only one mood are left out');
});

test('Watch together uses personal history and preferences when provided', () => {
  assert.equal(buildTogetherPicks.length, 1, 'the options object is the only input after titles');
  const first = buildTogetherPicks(synthetic, { type: 'movie', youMood: 'cosy', themMood: 'thrills' });
  const second = buildTogetherPicks(synthetic, {
    type: 'movie',
    youMood: 'cosy',
    themMood: 'thrills',
    profile: baseProfile({ moodCounts: { cosy: 99 }, favoriteGenres: ['Horror'], opened: { tt1000002: { count: 5 } } }),
  });
  assert.notDeepEqual(second.map((pick) => pick.id), first.map((pick) => pick.id), 'profile should change the recommended order');
});

test('Watch together filters by type, length and Not tonight genres', () => {
  const all = buildTogetherPicks(synthetic, { youMood: 'cosy', themMood: 'thrills' });
  assert.ok(all.every((pick) => pick.type === 'movie'));

  const series = buildTogetherPicks(synthetic, { type: 'series', youMood: 'cosy', themMood: 'thrills' });
  assert.deepEqual(series.map((pick) => pick.id), ['tt1000006']);

  const short = buildTogetherPicks(synthetic, { type: 'movie', youMood: 'cosy', themMood: 'thrills', length: 'short' });
  assert.deepEqual(short.map((pick) => pick.id), ['tt1000004', 'tt1000001']);

  const long = buildTogetherPicks(synthetic, { type: 'movie', youMood: 'cosy', themMood: 'thrills', length: 'long' });
  assert.deepEqual(long.map((pick) => pick.id), ['tt1000002']);

  const noComedy = buildTogetherPicks(synthetic, { type: 'movie', youMood: 'cosy', themMood: 'thrills', avoid: ['Comedy'] });
  assert.deepEqual(noComedy.map((pick) => pick.id), []);

  const sameMood = buildTogetherPicks(synthetic, { type: 'movie', youMood: 'cosy', themMood: 'cosy' });
  assert.ok(sameMood.some((pick) => pick.id === 'tt1000003'));

  const seriesLong = buildTogetherPicks(synthetic, { type: 'series', youMood: 'cosy', themMood: 'thrills', length: 'long' });
  assert.deepEqual(seriesLong.map((pick) => pick.id), ['tt1000006']);
});

test('a one-mood title is left out even with a high rating', () => {
  const picks = buildTogetherPicks(synthetic, { type: 'movie', youMood: 'cosy', themMood: 'thrills' });
  assert.equal(picks.find((pick) => pick.name === 'Only cosy'), undefined);
  assert.ok(picks.every((pick) => pick.name !== 'Only cosy'));
});

test('profile learns from opens and Not for me, and stays clean when loaded', () => {
  const meta = synthetic[0];
  let profile = defaultProfile(1000);
  profile = completeOnboarding(profile, ['Comedy', 'Sci-Fi', 'Comedy', 'NotAGenre', 'Action', 'Drama', 'Family'], 2000);
  assert.equal(profile.onboarded, true);
  assert.deepEqual(profile.favoriteGenres, ['Comedy', 'Sci-Fi', 'Action', 'Drama', 'Family']);

  profile = recordOpen(profile, meta, 'laugh', 3000);
  profile = recordOpen(profile, meta, 'laugh', 4000);
  assert.equal(profile.moodCounts.laugh, 2);
  assert.equal(profile.opened[meta.id].count, 2);
  assert.equal(profile.opened[meta.id].firstOpenedAt, 3000);
  assert.equal(profile.opened[meta.id].lastOpenedAt, 4000);

  profile = recordDismiss(profile, meta, 5000);
  assert.ok(profile.dismissed[meta.id]);
  profile = undoDismiss(profile, meta.id, 6000);
  assert.equal(profile.dismissed[meta.id], undefined);

  profile = setFavoriteGenres(profile, ['Horror', 'Horror', 'Fantasy']);
  assert.deepEqual(profile.favoriteGenres, ['Horror', 'Fantasy']);

  const cleared = clearHistory(profile, 7000);
  assert.deepEqual(cleared.moodCounts, {});
  assert.deepEqual(cleared.opened, {});
  assert.deepEqual(cleared.dismissed, {});
  assert.deepEqual(cleared.favoriteGenres, ['Horror', 'Fantasy']);
  assert.equal(cleared.onboarded, true);
  assert.equal(profile.moodCounts.laugh, 2, 'changes must not mutate the previous profile');

  const dirty = sanitizeProfile({
    onboarded: true,
    favoriteGenres: ['Comedy', 'Nope', 42, 'Comedy', 'Action', 'Drama', 'Horror', 'Family', 'Fantasy'],
    moodCounts: { laugh: -3, escape: '2', nope: 9 },
    opened: { bad: { count: 1 }, tt123: { count: -5, lastOpenedAt: 'x', name: 'Test', type: 'movie' } },
    dismissed: { nope: { at: 1 }, tt456: { at: 'bad', name: 'Hidden', type: 'series' } },
  });
  assert.deepEqual(dirty.favoriteGenres, ['Comedy', 'Action', 'Drama', 'Horror', 'Family']);
  assert.deepEqual(dirty.moodCounts, { escape: 2 });
  assert.equal(dirty.opened.tt123.count, 1);
  assert.equal(dirty.opened.bad, undefined);
  assert.equal(dirty.dismissed.nope, undefined);
  assert.equal(dirty.dismissed.tt456.name, 'Hidden');
});

test('profile saves to and loads from device storage', () => {
  const memory = new Map();
  const storage = {
    getItem: (key) => (memory.has(key) ? memory.get(key) : null),
    setItem: (key, value) => { memory.set(key, value); },
  };
  let profile = baseProfile({ favoriteGenres: ['Comedy'], moodCounts: { laugh: 1 } });
  profile = recordOpen(profile, synthetic[0], 'laugh', 3000);
  assert.equal(saveProfile(profile, storage), true);
  assert.deepEqual(loadProfile(storage), profile);

  memory.set('moodlight.profile.v1', '{bad json');
  assert.equal(loadProfile(storage).onboarded, false);
});

test('mood rows can hide homepage categories and filter to one category', () => {
  const profile = baseProfile({ moodCounts: { laugh: 3, cosy: 2 } });
  const date = new Date(2026, 11, 31, 14, 0);
  const hidden = selectMoodRows(seed, { profile, date, hour: 14, hiddenMoods: ['laugh', 'cry'] });
  assert.equal(hidden.some((row) => row.mood.id === 'laugh'), false);
  assert.equal(hidden.some((row) => row.mood.id === 'cry'), false);
  assert.ok(hidden.length > 0);

  const single = selectMoodRows(seed, { profile, date, hour: 14, moodId: 'romantic' });
  assert.equal(single.length, 1);
  assert.equal(single[0].mood.id, 'romantic');

  assert.deepEqual(setHiddenMoods(profile, ['laugh', 'nope', 'laugh']).hiddenMoods, ['laugh']);
});

test('multi-category rows show both matches first, then one-of matches', () => {
  const profile = baseProfile({ favoriteGenres: ['Comedy'] });
  const rows = selectMultiMoodRows(synthetic, {
    profile,
    type: 'movie',
    date: new Date(2026, 11, 31, 14, 0),
    hour: 14,
    moods: ['cosy', 'thrills'],
  });
  assert.equal(rows.length, 2);
  assert.equal(rows[0].mood.id, 'both');
  assert.deepEqual(rows[0].items.map((item) => item.id).sort(), ['tt1000001', 'tt1000002', 'tt1000004']);
  assert.equal(rows[1].mood.id, 'one');
  assert.deepEqual(rows[1].items.map((item) => item.id), ['tt1000003']);
  assert.ok(rows.every((row) => row.moodIdFor(row.items[0]) === 'cosy' || row.moodIdFor(row.items[0]) === 'thrills'));
  assert.equal(rows[0].moodIdFor(synthetic[0]), 'thrills');

  const single = selectMultiMoodRows(synthetic, { profile, moods: ['cosy'] });
  assert.deepEqual(single, [], 'one category uses the normal single-mood rows');
});

test('sort order changes the order inside a mood row', () => {
  assert.deepEqual(SORT_OPTIONS.map((option) => option.id), ['recommended', 'rating', 'popularity', 'newest']);
  const profile = baseProfile();
  const date = new Date(2026, 11, 31, 14, 0);
  const idsFor = (sort) => {
    const rows = selectMoodRows(synthetic, { profile, type: 'movie', date, hour: 14, moodId: 'cosy', sort });
    return rows[0].items.map((item) => item.id);
  };
  assert.deepEqual(idsFor('rating'), ['tt1000003', 'tt1000002', 'tt1000004', 'tt1000001']);
  assert.deepEqual(idsFor('popularity'), ['tt1000003', 'tt1000002', 'tt1000004', 'tt1000001']);
  assert.deepEqual(idsFor('newest'), ['tt1000004', 'tt1000003', 'tt1000002', 'tt1000001']);
});

test('season filters split series into 1, 2-3 and 4+ seasons', () => {
  assert.deepEqual(SEASON_FILTERS.map((option) => option.id), ['any', 'one', 'few', 'many']);
  const one = { seasonCount: 1 };
  const few = { seasonCount: 3 };
  const many = { seasonCount: 7 };
  const none = {};
  assert.equal(matchesSeasons(one, 'series', 'one'), true);
  assert.equal(matchesSeasons(few, 'series', 'one'), false);
  assert.equal(matchesSeasons(few, 'series', 'few'), true);
  assert.equal(matchesSeasons(many, 'series', 'few'), false);
  assert.equal(matchesSeasons(many, 'series', 'many'), true);
  assert.equal(matchesSeasons(none, 'series', 'many'), false);
  assert.equal(matchesSeasons(none, 'series', 'any'), true);
  assert.equal(matchesSeasons(one, 'movie', 'many'), true, 'movies are never filtered by seasons');

  const seriesWithCounts = seed.filter((item) => item.type === 'series' && Number(item.seasonCount) > 0);
  assert.ok(seriesWithCounts.length > 500, 'series should have season counts');
  assert.ok(seed.filter((item) => item.type === 'series' && item.seasonCount === 1).length > 20);
  assert.ok(seed.filter((item) => item.type === 'series' && item.seasonCount >= 4).length > 20);
});

test('similar titles share type and genres, and seen similar only uses Stremio imports', () => {
  const dismissed = { tt1000004: { at: 1, name: 'Both mid', type: 'movie' } };
  const similar = selectSimilarTitles(synthetic, synthetic[0]);
  assert.deepEqual(similar.map((item) => item.id), ['tt1000002', 'tt1000004']);
  assert.deepEqual(selectSimilarTitles(synthetic, synthetic[0], { dismissed }).map((item) => item.id), ['tt1000002']);
  assert.ok(similar.every((item) => item.type === 'movie'), 'similar list keeps the same type');

  const likes = {
    tt1000002: { status: 'liked' },
    tt1000004: { status: 'loved' },
    tt1000001: { status: 'watched' },
  };
  const seen = selectSeenSimilarTitles(synthetic, likes, synthetic[0]);
  assert.deepEqual(seen.map((item) => item.id), ['tt1000002'], 'only liked or loved titles with a strong genre match count');
  assert.deepEqual(selectSeenSimilarTitles(synthetic, {}, synthetic[0]), []);
});

test('browse list shows every matching title in one flat list, with no mood rows', () => {
  const profile = baseProfile();
  const date = new Date(2026, 11, 31, 14, 0);
  const az = (list) => list.map((item) => item.id);

  const all = selectBrowseTitles(synthetic, { profile, type: 'movie', date, hour: 14, sort: 'rating' });
  assert.deepEqual(az(all), ['tt1000003', 'tt1000005', 'tt1000002', 'tt1000004', 'tt1000001']);
  assert.ok(all.every((item) => item.type === 'movie'));

  const featured = selectBrowseTitles(synthetic, { profile, type: 'movie', date, hour: 14, featuredId: 'tt1000002', sort: 'rating' });
  assert.equal(featured.some((item) => item.id === 'tt1000002'), false, 'featured title is left out of the list');

  const dismissed = baseProfile({ dismissed: { tt1000005: { at: 1, name: 'Neither mood', type: 'movie' } } });
  const withoutDismissed = selectBrowseTitles(synthetic, { profile: dismissed, type: 'movie', date, hour: 14, sort: 'rating' });
  assert.equal(withoutDismissed.some((item) => item.id === 'tt1000005'), false);

  const category = selectBrowseTitles(synthetic, { profile, type: 'movie', date, hour: 14, moods: ['cosy'], sort: 'rating' });
  assert.deepEqual(az(category), ['tt1000003', 'tt1000002', 'tt1000004', 'tt1000001']);

  const both = selectBrowseTitles(synthetic, { profile, type: 'movie', date, hour: 14, moods: ['cosy', 'thrills'], sort: 'rating' });
  assert.deepEqual(az(both).slice(0, 3).sort(), ['tt1000001', 'tt1000002', 'tt1000004'], 'titles that match every picked mood come first');
  assert.equal(both[3].id, 'tt1000003', 'titles that match only one picked mood come after');

  const byRating = selectBrowseTitles(synthetic, { profile, type: 'movie', date, hour: 14, sort: 'rating' });
  assert.deepEqual(az(byRating), ['tt1000003', 'tt1000005', 'tt1000002', 'tt1000004', 'tt1000001']);
});

test('the Cry row is called Cry me a river', () => {
  assert.equal(MOODS.find((mood) => mood.id === 'cry').rowTitle, 'Cry me a river');
});

test('Stremio library items become local opens and the app link works', () => {
  const items = [
    { _id: 'tt1000002', name: 'Both high', type: 'movie', removed: false, state: { timesWatched: 2 } },
    { _id: 'tt1000003', name: 'Only cosy', type: 'movie', removed: false, state: { lastWatched: '2026-01-01T00:00:00Z' } },
    { _id: 'tt2000001', name: 'Unwatched in library', type: 'series', removed: false, state: {} },
    { _id: 'tt2000002', name: 'Removed and unwatched', type: 'movie', removed: true, state: {} },
    { _id: 'tt2000003', name: 'Removed but watched', type: 'movie', removed: true, state: { timesWatched: 1 } },
  ];
  const entries = activityFromStremio(items, synthetic);
  assert.deepEqual(entries.map((entry) => entry.meta.id), ['tt1000002', 'tt1000003', 'tt2000001', 'tt2000003']);
  assert.equal(entries[0].count, 2);
  assert.equal(entries[0].watched, true);
  assert.equal(entries.find((entry) => entry.meta.id === 'tt2000001').watched, false);
  assert.equal(moodForGenres(['Comedy', 'Thriller']), 'laugh');

  let profile = baseProfile({ favoriteGenres: ['Comedy'] });
  profile = importStremioActivity(profile, entries, 5000);
  assert.equal(profile.opened.tt1000002.count, 2);
  assert.equal(profile.opened.tt1000002.imported, true);
  assert.ok(profile.moodCounts.laugh >= 1);
  const laughCount = profile.moodCounts.laugh;
  profile = importStremioActivity(profile, entries, 6000);
  assert.equal(profile.moodCounts.laugh, laughCount, 'a second sync must not count the same title again');

  assert.equal(stremioAppUrl({ id: 'tt1000002', type: 'movie' }), 'stremio:///detail/movie/tt1000002');
  assert.equal(stremioAppUrl({ id: 'tt1000006', type: 'series' }), 'stremio:///detail/series/tt1000006');
});

test('movie length filters cover under 100 mins, under 2 hours and over 2 hours', () => {
  assert.deepEqual(LENGTH_FILTERS.movie.map((option) => option.label), ['Any', 'Under 100 mins', 'Under 2 hours', 'Over 2 hours']);
  assert.deepEqual(LENGTH_FILTERS.series.map((option) => option.id), ['any', 'short', 'long']);
  assert.deepEqual(LENGTH_FILTERS.series.map((option) => option.label), ['Any', 'Short, under 40 min', 'Long, over 40 min']);
  assert.equal(matchesLength({ runtimeMinutes: 39 }, 'series', 'short'), true);
  assert.equal(matchesLength({ runtimeMinutes: 40 }, 'series', 'short'), false);
  assert.equal(matchesLength({ runtimeMinutes: 40 }, 'series', 'long'), false);
  assert.equal(matchesLength({ runtimeMinutes: 41 }, 'series', 'long'), true);

  const under100 = buildTogetherPicks(synthetic, { type: 'movie', youMood: 'cosy', themMood: 'thrills', length: 'under100' });
  assert.deepEqual(under100.map((pick) => pick.id), ['tt1000004', 'tt1000001']);

  const under120 = buildTogetherPicks(synthetic, { type: 'movie', youMood: 'cosy', themMood: 'thrills', length: 'under120' });
  assert.deepEqual(under120.map((pick) => pick.id), ['tt1000004', 'tt1000001']);

  const over120 = buildTogetherPicks(synthetic, { type: 'movie', youMood: 'cosy', themMood: 'thrills', length: 'over120' });
  assert.deepEqual(over120.map((pick) => pick.id), ['tt1000002']);

  assert.equal(matchesLength({ runtimeMinutes: 110 }, 'movie', 'under120'), true);
  assert.equal(matchesLength({ runtimeMinutes: 120 }, 'movie', 'under120'), false);
  assert.equal(matchesLength({ runtimeMinutes: 120 }, 'movie', 'over120'), false);
  assert.equal(matchesLength({ runtimeMinutes: 121 }, 'movie', 'over120'), true);
  assert.equal(matchesLength({ runtimeMinutes: 120 }, 'movie', 'under100'), false);
});

test('continue watching uses Stremio progress and leaves out finished titles', () => {
  const items = [
    { _id: 'tt1000002', name: 'Both high', type: 'movie', removed: false, state: { timeOffset: 1800000, duration: 7200000, lastWatched: '2026-01-02T00:00:00Z', timesWatched: 0 } },
    { _id: 'tt1000003', name: 'Only cosy', type: 'movie', removed: false, state: { timeOffset: 0, duration: 5400000, timesWatched: 1, flaggedWatched: 1 } },
    { _id: 'tt1000001', name: 'Cosy start', type: 'movie', removed: false, state: { timeOffset: 6600000, duration: 6900000, timesWatched: 0 } },
    { _id: 'tt1000004', name: 'Thrills', type: 'movie', removed: false, state: { timeOffset: 900000, duration: 6000000, lastWatched: '2026-01-03T00:00:00Z', timesWatched: 0 } },
  ];
  const entries = activityFromStremio(items, synthetic);
  const inProgress = entries.filter((entry) => entry.progress > 0).map((entry) => [entry.meta.id, entry.progress]);
  assert.deepEqual(inProgress, [['tt1000002', 25], ['tt1000001', 96], ['tt1000004', 15]]);

  const profile = importStremioActivity(baseProfile(), entries, 5000);
  const row = selectContinueWatching(synthetic, profile.opened, { limit: 8 });
  assert.deepEqual(row.map((item) => item.id), ['tt1000004', 'tt1000002', 'tt1000001']);
  assert.equal(row[0].progress, 15);
  assert.equal(row[2].progress, 96, 'a title paused near the end stays in progress, like Stremio');

  const noDuration = activityFromStremio([{ _id: 'tt1000005', name: 'Neither mood', type: 'series', removed: false, state: { timeOffset: 120000 } }], synthetic);
  assert.equal(noDuration[0].progress, 1, 'an item without a duration still counts as in progress');

  const fresh = synthetic.find((item) => item.id === 'tt1000003');
  const local = recordOpen(baseProfile({ opened: profile.opened }), fresh, 'cosy', 9000);
  assert.equal(selectContinueWatching(synthetic, local.opened).some((item) => item.id === 'tt1000003'), false, 'a local open has no progress, so it is not continue watching');
});

test('Stremio likes and loves are imported, kept and listed', () => {
  const entries = [
    { id: 'tt1000002', name: 'Both high', type: 'movie', status: 'liked', poster: '' },
    { id: 'tt1000001', name: 'Cosy start', type: 'movie', status: 'loved', poster: '' },
  ];
  let profile = importStremioLikes(baseProfile(), entries, 2000);
  assert.equal(profile.likes.tt1000002.status, 'liked');
  assert.equal(profile.likes.tt1000001.status, 'loved');

  const loaded = sanitizeProfile(JSON.parse(JSON.stringify(profile)));
  assert.equal(loaded.likes.tt1000001.status, 'loved');
  assert.equal(loaded.likes.tt1000001.name, 'Cosy start');

  profile = setLikeStatus(profile, synthetic.find((item) => item.id === 'tt1000002'), null, 3000);
  assert.equal(profile.likes.tt1000002, undefined, 'a null status removes the like');

  const savedProfile = importStremioActivity(baseProfile(), [
    { meta: synthetic.find((item) => item.id === 'tt1000002'), saved: true, count: 1 },
    { meta: synthetic.find((item) => item.id === 'tt1000001'), saved: false, count: 1 },
  ], 4000);
  const row = selectSavedTitles(synthetic, savedProfile.saved);
  assert.deepEqual(row.map((item) => item.id), ['tt1000002'], 'only saved library titles show on the Saved page');
  const cleared = setSavedStatus(savedProfile, synthetic.find((item) => item.id === 'tt1000002'), false, 5000);
  assert.equal(cleared.saved.tt1000002, undefined, 'clearing a saved title removes it');
});

test('day key uses the local calendar date', () => {
  assert.equal(dayKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.equal(dayKey(new Date(2026, 11, 31, 0, 1)), '2026-12-31');
});
