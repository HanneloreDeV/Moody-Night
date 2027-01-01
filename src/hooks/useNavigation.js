import { useCallback, useEffect, useRef, useState } from 'react';
import { VIEWS, viewFromHash, viewHref } from '../components/Header.jsx';
import { installTvNavigation } from '../lib/tvNav.js';

const VIEW_IDS = VIEWS.map((item) => item.id);

// View routing through the URL hash, plus the detail, preview and tune panel
// state. Also handles arrow-key navigation and the back button on Android TV.
export function useNavigation({ isTv }) {
  const [view, setView] = useState(() => viewFromHash());
  const [detail, setDetail] = useState(null);
  const [preview, setPreview] = useState(null);
  const [showProfile, setShowProfile] = useState(false);

  const viewRef = useRef(view);
  viewRef.current = view;

  const navigate = useCallback((next) => {
    if (!VIEW_IDS.includes(next)) return;
    setView(next);
    setDetail(null);
    setPreview(null);
    const href = viewHref(next);
    if (window.location.hash !== href) window.history.pushState(null, '', href);
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const syncFromHash = () => {
      const next = viewFromHash();
      if (next === viewRef.current) return;
      setView(next);
      setDetail(null);
      setPreview(null);
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', syncFromHash);
    window.addEventListener('popstate', syncFromHash);
    return () => {
      window.removeEventListener('hashchange', syncFromHash);
      window.removeEventListener('popstate', syncFromHash);
    };
  }, []);

  useEffect(() => {
    if (!isTv) return undefined;
    return installTvNavigation();
  }, [isTv]);

  useEffect(() => {
    if (!isTv) return undefined;
    const onBack = () => {
      let handled = false;
      if (showProfile) { setShowProfile(false); handled = true; }
      else if (detail) { setDetail(null); handled = true; }
      else if (preview) { setPreview(null); handled = true; }
      window.__moodyBackHandled = handled;
    };
    window.addEventListener('moody-back-request', onBack);
    return () => window.removeEventListener('moody-back-request', onBack);
  }, [isTv, showProfile, detail, preview]);

  const openDetail = useCallback((pick) => {
    if (!pick?.meta) return;
    setDetail({ meta: pick.meta, mood: pick.mood });
  }, []);
  const closeDetail = useCallback(() => setDetail(null), []);

  const showPreview = useCallback((meta, moodId) => setPreview({ meta, moodId }), []);
  const hidePreview = useCallback(() => setPreview(null), []);

  const openProfile = useCallback(() => setShowProfile(true), []);
  const closeProfile = useCallback(() => setShowProfile(false), []);

  return {
    view,
    setView,
    navigate,
    detail,
    openDetail,
    closeDetail,
    preview,
    showPreview,
    hidePreview,
    showProfile,
    openProfile,
    closeProfile,
  };
}
