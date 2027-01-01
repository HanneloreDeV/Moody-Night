import { useCallback, useMemo } from 'react';
import { MOOD_BY_ID, genresOf, matchesMood, primaryMood } from '../lib/moods.js';
import {
  matchesLength,
  matchesSeasons,
  selectBrowseTitles,
  selectFeatured,
  selectMoodRows,
  selectSeenSimilarTitles,
  selectSimilarTitles,
} from '../lib/recommend.js';

// Builds the featured pick, mood rows, browse list and similar titles for the
// current view, profile and browse filters.
export function usePicks({ catalog, profile, view, browse, hour, pickDate, isTv, detail }) {
  const featuredMood = useMemo(() => primaryMood(profile, hour), [profile, hour]);
  const typeFilter = view === 'movies' ? 'movie' : view === 'series' ? 'series' : 'all';
  const isBrowse = view === 'movies' || view === 'series';

  const browseCatalog = useMemo(() => {
    if (!isBrowse) return catalog;
    return catalog.filter((meta) =>
      matchesLength(meta, typeFilter, browse.length) &&
      matchesSeasons(meta, typeFilter, browse.seasons) &&
      !genresOf(meta).some((genre) => browse.avoid.includes(genre)));
  }, [isBrowse, catalog, typeFilter, browse.length, browse.seasons, browse.avoid]);

  const selectedMoods = useMemo(
    () => (isBrowse ? browse.category.map((id) => MOOD_BY_ID[id]).filter(Boolean) : []),
    [isBrowse, browse.category],
  );

  const featured = useMemo(() => {
    if (view === 'together') return null;
    const mood = selectedMoods.length ? selectedMoods[0] : undefined;
    return selectFeatured(browseCatalog, { profile, type: typeFilter, date: pickDate, hour, mood });
  }, [view, browseCatalog, profile, typeFilter, pickDate, hour, selectedMoods]);

  const rows = useMemo(() => {
    if (view === 'together' || isBrowse) return [];
    return selectMoodRows(catalog, {
      profile,
      type: 'all',
      date: pickDate,
      hour,
      featuredId: featured?.meta?.id,
      perRow: isTv ? 6 : 8,
      hiddenMoods: profile.hiddenMoods,
      moodId: 'all',
    });
  }, [view, isBrowse, catalog, profile, pickDate, hour, featured, isTv]);

  const browseTitles = useMemo(() => {
    if (!isBrowse) return [];
    return selectBrowseTitles(browseCatalog, {
      profile,
      type: typeFilter,
      date: pickDate,
      hour,
      featuredId: featured?.meta?.id,
      moods: selectedMoods,
      sort: browse.sort,
    });
  }, [isBrowse, browseCatalog, profile, typeFilter, pickDate, hour, featured, selectedMoods, browse.sort]);

  const browseMoodFor = useCallback((meta) => {
    if (selectedMoods.length === 1) return selectedMoods[0].id;
    if (selectedMoods.length > 1) {
      return (selectedMoods.find((mood) => matchesMood(meta, mood)) || selectedMoods[0]).id;
    }
    return featuredMood.id;
  }, [selectedMoods, featuredMood]);

  const visibleTitles = browseTitles.slice(0, browse.visibleCount);

  const similarTitles = useMemo(
    () => (detail ? selectSimilarTitles(catalog, detail.meta, { dismissed: profile.dismissed, limit: 12 }) : []),
    [detail, catalog, profile.dismissed],
  );

  const seenSimilarTitles = useMemo(
    () => (detail ? selectSeenSimilarTitles(catalog, profile.opened, detail.meta, { limit: 12 }) : []),
    [detail, catalog, profile.opened],
  );

  return {
    featuredMood,
    typeFilter,
    isBrowse,
    featured,
    rows,
    browseTitles,
    visibleTitles,
    browseMoodFor,
    similarTitles,
    seenSimilarTitles,
  };
}
