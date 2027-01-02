import { useCallback, useEffect, useRef, useState } from 'react';
import {
  activityFromStremio,
  clearStremioSession,
  fetchStremioAddons,
  fetchStremioLibrary,
  fetchStremioLikes,
  fetchStremioTitleState,
  loadStremioSession,
  loginStremio,
  saveStremioSession,
  sendStremioRating,
  setStremioLibrarySaved,
  setStremioLibraryWatched,
} from '../lib/stremio.js';
import {
  importStremioActivity,
  importStremioLikes,
  removeStremioActivity,
  mergeTitleState,
  setLikeStatus,
  setSavedStatus,
  setWatchedStatus,
} from '../lib/profile.js';

// Stremio account state: sign in, sync of the library and the likes, and the
// status changes (like, love, saved, watched) for one title.
export function useStremio({ setProfile, catalogRef, showToast }) {
  const [stremio, setStremio] = useState(null);
  const [stremioBusy, setStremioBusy] = useState(false);
  const [stremioError, setStremioError] = useState('');
  const mutationVersions = useRef({});
  const mutationQueues = useRef({});
  const refreshVersion = useRef(0);

  const queueMutation = useCallback((key, operation) => {
    const previous = mutationQueues.current[key] || Promise.resolve();
    const next = previous.catch(() => {}).then(operation);
    mutationQueues.current[key] = next;
    return next;
  }, []);

  const syncStremio = useCallback(async (session, { silent = false } = {}) => {
    const authKey = session?.authKey;
    if (!authKey) return false;
    if (!silent) {
      setStremioBusy(true);
      setStremioError('');
    }
    let ok = false;
    try {
      const [libraryResult, addonsResult, likesResult] = await Promise.allSettled([
        fetchStremioLibrary(authKey),
        fetchStremioAddons(authKey),
        fetchStremioLikes(authKey),
      ]);
      const items = libraryResult.status === 'fulfilled' ? libraryResult.value : null;
      const addons = addonsResult.status === 'fulfilled' ? addonsResult.value : null;
      if (items) {
        const entries = activityFromStremio(items, catalogRef.current);
        setProfile((previous) => importStremioActivity(previous, entries));
        ok = true;
      }
      const likes = likesResult.status === 'fulfilled' && Array.isArray(likesResult.value)
        ? likesResult.value
        : null;
      if (likes) {
        setProfile((previous) => importStremioLikes(previous, likes));
      }
      const libraryCount = items
        ? items.filter((item) => item && !item.removed).length
        : (session.libraryCount || 0);
      const watchedCount = items
        ? items.filter((item) => {
            const state = item?.state || {};
            return Number(state.timesWatched) > 0 || Number(state.flaggedWatched) > 0;
          }).length
        : (session.watchedCount || 0);
      const addonList = Array.isArray(addons)
        ? addons
            .map((addon) => ({ name: addon?.manifest?.name || addon?.name || '' }))
            .filter((addon) => addon.name)
        : (Array.isArray(session.addons) ? session.addons : []);
      const nextSession = {
        ...session,
        addons: addonList,
        libraryCount,
        watchedCount,
        syncedAt: Date.now(),
      };
      saveStremioSession(nextSession);
      setStremio(nextSession);
      if (!ok) setStremioError('Stremio library could not be read. Try again.');
    } catch (error) {
      setStremioError(error?.message || 'Could not reach Stremio.');
    } finally {
      setStremioBusy(false);
    }
    return ok;
  }, [setProfile, catalogRef]);

  const signInStremio = useCallback(async (email, password) => {
    setStremioBusy(true);
    setStremioError('');
    try {
      const base = await loginStremio(email, password);
      const session = {
        authKey: base.authKey,
        email: base?.user?.email || email,
        addons: [],
        libraryCount: 0,
        watchedCount: 0,
        syncedAt: 0,
      };
      saveStremioSession(session);
      setStremio(session);
      await syncStremio(session);
    } catch (error) {
      setStremioBusy(false);
      setStremioError(error?.wrongPass ? 'Wrong email or password.' : error?.message || 'Could not sign in to Stremio.');
    }
  }, [syncStremio]);

  // Sends a like, a love or a removal to Stremio. The local state changes at
  // once and goes back to the previous status if Stremio refuses the change.
  const rateTitle = useCallback(async (meta, status, previousStatus) => {
    if (!meta?.id) return false;
    const authKey = stremio?.authKey;
    if (!authKey) {
      showToast('Sign in to Stremio in Tune my picks to like titles.');
      return false;
    }
    const key = `like:${meta.id}`;
    const version = (mutationVersions.current[key] || 0) + 1;
    mutationVersions.current[key] = version;
    setProfile((previous) => setLikeStatus(previous, meta, status));
    try {
      await queueMutation(key, () => sendStremioRating(authKey, meta, status));
      if (mutationVersions.current[key] !== version) return true;
      if (status === 'liked') showToast(`Liked “${meta.name}” on Stremio.`);
      else if (status === 'loved') showToast(`Loved “${meta.name}” on Stremio.`);
      else showToast(`Removed your like from “${meta.name}”.`);
      return true;
    } catch (error) {
      if (mutationVersions.current[key] === version) {
        setProfile((previous) => setLikeStatus(previous, meta, previousStatus));
        showToast(error?.message || 'Stremio did not accept the change.');
      }
      return false;
    }
  }, [stremio, setProfile, showToast, queueMutation]);

  // The local state changes at once and goes back if Stremio refuses.
  const saveTitle = useCallback(async (meta, saved, previousSaved) => {
    if (!meta?.id) return false;
    const authKey = stremio?.authKey;
    if (!authKey) {
      showToast('Sign in to Stremio in Tune my picks to save titles.');
      return false;
    }
    const key = `saved:${meta.id}`;
    const version = (mutationVersions.current[key] || 0) + 1;
    mutationVersions.current[key] = version;
    setProfile((previous) => setSavedStatus(previous, meta, saved));
    try {
      await queueMutation(key, () => setStremioLibrarySaved(authKey, meta, saved));
      if (mutationVersions.current[key] !== version) return true;
      showToast(saved ? `Saved “${meta.name}” to your Stremio library.` : `Removed “${meta.name}” from your Stremio library.`);
      return true;
    } catch (error) {
      if (mutationVersions.current[key] === version) {
        setProfile((previous) => setSavedStatus(previous, meta, previousSaved));
        showToast(error?.message || 'Stremio did not accept the change.');
      }
      return false;
    }
  }, [stremio, setProfile, showToast, queueMutation]);

  // Reads the current like, saved and watched state of one title from Stremio
  // and applies it. Runs when a detail page opens and after a reload, so the
  // buttons always show what the Stremio account has now.
  const refreshTitleState = useCallback(async (meta) => {
    const authKey = stremio?.authKey;
    if (!authKey || !meta?.id) return false;
    const version = refreshVersion.current + 1;
    refreshVersion.current = version;
    try {
      const state = await fetchStremioTitleState(authKey, meta);
      if (refreshVersion.current !== version) return false;
      if (!state || !Object.keys(state).length) return false;
      setProfile((previous) => mergeTitleState(previous, meta, state));
      return true;
    } catch {
      return false;
    }
  }, [stremio, setProfile]);

  const watchedTitle = useCallback(async (meta, watched, previousWatched) => {
    if (!meta?.id) return false;
    const authKey = stremio?.authKey;
    if (!authKey) {
      showToast('Sign in to Stremio in Tune my picks to mark titles as watched.');
      return false;
    }
    const key = `watched:${meta.id}`;
    const version = (mutationVersions.current[key] || 0) + 1;
    mutationVersions.current[key] = version;
    setProfile((previous) => setWatchedStatus(previous, meta, watched));
    try {
      await queueMutation(key, () => setStremioLibraryWatched(authKey, meta, watched));
      if (mutationVersions.current[key] !== version) return true;
      showToast(watched ? `Marked “${meta.name}” as watched in Stremio.` : `Marked “${meta.name}” as not watched in Stremio.`);
      return true;
    } catch (error) {
      if (mutationVersions.current[key] === version) {
        setProfile((previous) => setWatchedStatus(previous, meta, previousWatched));
        showToast(error?.message || 'Stremio did not accept the change.');
      }
      return false;
    }
  }, [stremio, setProfile, showToast, queueMutation]);

  const signOutStremio = useCallback(() => {
    setProfile((previous) => removeStremioActivity(previous));
    clearStremioSession();
    setStremio(null);
    setStremioError('');
    showToast('Signed out of Stremio on this device.');
  }, [setProfile, showToast]);

  useEffect(() => {
    const saved = loadStremioSession();
    if (saved) syncStremio(saved, { silent: true });
  }, [syncStremio]);

  return {
    stremio,
    stremioBusy,
    stremioError,
    syncStremio,
    signInStremio,
    signOutStremio,
    rateTitle,
    saveTitle,
    watchedTitle,
    refreshTitleState,
  };
}
