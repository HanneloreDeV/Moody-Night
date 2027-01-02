import { useCallback, useEffect, useState } from 'react';
import {
  clearDismissed,
  clearHistory,
  completeOnboarding,
  loadProfile,
  recordDismiss,
  recordOpen,
  saveProfile,
  setFavoriteGenres,
  setHiddenMoods,
  undoDismiss,
} from '../lib/profile.js';

// Profile state: loads once, saves on each change and exposes the profile
// actions. Messages and panel closing stay in App.
export function useProfile() {
  const [profile, setProfile] = useState(() => loadProfile());

  useEffect(() => {
    saveProfile(profile);
  }, [profile]);

  const openTitle = useCallback((meta, moodId) => {
    setProfile((previous) => recordOpen(previous, meta, moodId));
  }, []);

  const dismissTitle = useCallback((meta) => {
    setProfile((previous) => recordDismiss(previous, meta));
  }, []);

  const undoDismissedTitle = useCallback((id) => {
    setProfile((previous) => undoDismiss(previous, id));
  }, []);

  const finishOnboarding = useCallback((genres) => {
    setProfile((previous) => completeOnboarding(previous, genres));
  }, []);

  const saveGenres = useCallback((genres) => {
    setProfile((previous) => setFavoriteGenres(previous, genres));
  }, []);

  const clearLearning = useCallback(() => {
    setProfile((previous) => clearHistory(previous));
  }, []);

  const clearDismissedTitles = useCallback(() => {
    setProfile((previous) => clearDismissed(previous));
  }, []);

  const toggleHiddenMood = useCallback((moodId) => {
    setProfile((previous) => {
      const current = previous.hiddenMoods || [];
      const next = current.includes(moodId)
        ? current.filter((id) => id !== moodId)
        : [...current, moodId];
      return setHiddenMoods(previous, next);
    });
  }, []);

  return {
    profile,
    setProfile,
    recordOpen: openTitle,
    recordDismiss: dismissTitle,
    undoDismiss: undoDismissedTitle,
    completeOnboarding: finishOnboarding,
    setFavoriteGenres: saveGenres,
    clearHistory: clearLearning,
    clearDismissed: clearDismissedTitles,
    toggleHiddenMood,
  };
}
