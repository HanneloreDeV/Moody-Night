import { useCallback, useEffect, useState } from 'react';
import {
  activityFromStremio,
  clearStremioSession,
  fetchStremioAddons,
  fetchStremioLibrary,
  loadStremioSession,
  loginStremio,
  saveStremioSession,
} from '../lib/stremio.js';
import { importStremioActivity } from '../lib/profile.js';

export function useStremio({ setProfile, catalogRef, showToast }) {
  const [stremio, setStremio] = useState(() => loadStremioSession());
  const [stremioBusy, setStremioBusy] = useState(false);
  const [stremioError, setStremioError] = useState('');

  const syncStremio = useCallback(async (session, options = {}) => {
    if (!session?.authKey) return false;
    setStremioBusy(true);
    setStremioError('');
    try {
      // The library is the important part. A failed add-on request must not
      // stop the library and watch history from syncing.
      const [items, addonResult] = await Promise.all([
        fetchStremioLibrary(session.authKey),
        fetchStremioAddons(session.authKey)
          .then((list) => ({ ok: true, list }))
          .catch(() => ({ ok: false, list: [] })),
      ]);
      const addons = addonResult.ok ? addonResult.list : (session.addons || []);
      const entries = activityFromStremio(items, catalogRef.current);
      const watchedCount = entries.filter((entry) => entry.watched).length;
      const nextSession = {
        authKey: session.authKey,
        email: session.email || '',
        addons: addons
          .filter((addon) => addon && typeof addon.name === 'string')
          .map((addon) => ({ name: addon.name })),
        libraryCount: entries.length,
        watchedCount,
        syncedAt: Date.now(),
      };
      setProfile((previous) => importStremioActivity(previous, entries));
      saveStremioSession(nextSession);
      setStremio(nextSession);
      if (!options.silent) {
        showToast(`Stremio synced. ${entries.length} ${entries.length === 1 ? 'title' : 'titles'} from your account now count as opened.`);
      }
      return true;
    } catch (error) {
      setStremioError(error?.message || 'Stremio sync failed.');
      return false;
    } finally {
      setStremioBusy(false);
    }
  }, [catalogRef, setProfile, showToast]);

  const signInStremio = useCallback(async (email, password) => {
    setStremioBusy(true);
    setStremioError('');
    try {
      const auth = await loginStremio(email, password);
      const base = {
        authKey: auth.authKey,
        email: auth.user?.email || email,
        addons: [],
        libraryCount: 0,
        watchedCount: 0,
        syncedAt: 0,
      };
      saveStremioSession(base);
      setStremio(base);
      await syncStremio(base);
    } catch (error) {
      setStremioBusy(false);
      setStremioError(error?.wrongPass ? 'Wrong email or password.' : error?.message || 'Could not sign in to Stremio.');
    }
  }, [syncStremio]);

  const signOutStremio = useCallback(() => {
    clearStremioSession();
    setStremio(null);
    setStremioError('');
    showToast('Signed out of Stremio on this device.');
  }, [showToast]);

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
  };
}
