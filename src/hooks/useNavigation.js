import { useCallback, useEffect, useRef, useState } from 'react';
import { VIEWS } from '../components/Header.jsx';
import { installTvNavigation } from '../lib/tvNav.js';
import { detailHref, matchRoute, viewHref } from '../lib/route.js';

const VIEW_IDS = VIEWS.map((item) => item.id);

export { detailHref };

// Routing through the URL hash with the route table in lib/route.js. The hash
// is the source of truth for the page and active navigation item. Also keeps
// the preview and tune panel state, and handles arrow keys and the back button on TV.
export function useNavigation({ isTv }) {
  const [route, setRoute] = useState(() => matchRoute());
  const [detail, setDetail] = useState(null);
  const [preview, setPreview] = useState(null);
  const [showProfile, setShowProfile] = useState(false);

  const detailRef = useRef(detail);
  detailRef.current = detail;

  const view = route.view;
  const detailTarget = route.page === 'detail' ? { type: route.type, slug: route.slug } : null;
  const routeKey = `${route.name}:${route.view}:${route.type || ''}:${route.slug || ''}`;

  // Every page load and route change starts at the top of the page.
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [routeKey]);

  useEffect(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
  }, []);

  const goToHash = useCallback((href, { replace = false } = {}) => {
    if (window.location.hash !== href) {
      if (replace) window.history.replaceState(null, '', href);
      else window.history.pushState(null, '', href);
    }
    setRoute(matchRoute(href));
  }, []);

  const navigate = useCallback((next) => {
    if (!VIEW_IDS.includes(next)) return;
    setDetail(null);
    setPreview(null);
    goToHash(viewHref(next), { replace: route.page === 'detail' });
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [goToHash, route.page]);
  const setView = navigate;

  useEffect(() => {
    const syncFromHash = () => {
      const next = matchRoute();
      if (next.page === 'detail') {
        const current = detailRef.current?.meta;
        if (current && detailHref(current, next.view) === globalThis.location?.hash) {
          setRoute(next);
          return;
        }
        setRoute(next);
        setDetail(null);
        setPreview(null);
        return;
      }
      setRoute(next);
      setDetail(null);
      setPreview(null);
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
      else if (route.page === 'detail') {
        setDetail(null);
        goToHash(viewHref(route.view), { replace: true });
        handled = true;
      }
      else if (preview) { setPreview(null); handled = true; }
      window.__moodyBackHandled = handled;
    };
    window.addEventListener('moody-back-request', onBack);
    return () => window.removeEventListener('moody-back-request', onBack);
  }, [isTv, showProfile, route, preview, goToHash]);

  const openDetail = useCallback((pick, { push = true } = {}) => {
    if (!pick?.meta) return;
    setDetail({ meta: pick.meta, mood: pick.mood });
    if (!push) return;
    const href = detailHref(pick.meta, route.view);
    // If the URL is already a detail URL, replace it so the browser Back
    // button returns to the list, not to the previous title.
    goToHash(href, { replace: route.page === 'detail' });
  }, [goToHash, route.page, route.view]);

  const closeDetail = useCallback(() => {
    setDetail(null);
    goToHash(viewHref(route.view), { replace: route.page === 'detail' });
  }, [goToHash, route.page, route.view]);

  const showPreview = useCallback((meta, moodId) => setPreview({ meta, moodId }), []);
  const hidePreview = useCallback(() => setPreview(null), []);

  const openProfile = useCallback(() => setShowProfile(true), []);
  const closeProfile = useCallback(() => setShowProfile(false), []);

  return {
    view,
    page: route.page,
    setView,
    navigate,
    detail,
    detailTarget,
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
