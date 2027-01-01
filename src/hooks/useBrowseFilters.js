import { useCallback, useEffect, useState } from 'react';

export const BROWSE_PAGE_SIZE = 24;

export function useBrowseFilters(view) {
  const [category, setCategory] = useState([]);
  const [sort, setSort] = useState('recommended');
  const [seasons, setSeasons] = useState('any');
  const [length, setLength] = useState('any');
  const [avoid, setAvoid] = useState([]);
  const [visibleCount, setVisibleCount] = useState(BROWSE_PAGE_SIZE);

  useEffect(() => {
    setCategory([]);
    setSort('recommended');
    setSeasons('any');
    setLength('any');
    setAvoid([]);
  }, [view]);

  useEffect(() => {
    setVisibleCount(BROWSE_PAGE_SIZE);
  }, [view, category, sort, seasons, length, avoid]);

  const toggleCategory = useCallback((id) => {
    setCategory((current) => {
      if (id === 'all') return [];
      return current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
    });
  }, []);

  const toggleAvoid = useCallback((genre) => {
    setAvoid((current) => (current.includes(genre)
      ? current.filter((item) => item !== genre)
      : [...current, genre]));
  }, []);

  const reset = useCallback(() => {
    setCategory([]);
    setSort('recommended');
    setSeasons('any');
    setLength('any');
    setAvoid([]);
  }, []);

  const loadMore = useCallback(() => {
    setVisibleCount((count) => count + BROWSE_PAGE_SIZE);
  }, []);

  return {
    category,
    sort,
    seasons,
    length,
    avoid,
    visibleCount,
    setCategory: toggleCategory,
    setSort,
    setSeasons,
    setLength,
    setAvoid: toggleAvoid,
    reset,
    loadMore,
  };
}
