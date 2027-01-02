import { useEffect } from 'react';
import { fetchCinemetaBySlug, fetchCinemetaTitle } from '../lib/catalog.js';
import { metaChanged } from '../lib/meta.js';
import { slugify } from '../lib/route.js';

export function useDetailData({
  detailTarget,
  detail,
  catalog,
  profile,
  featuredMood,
  openDetail,
  stremio,
  refreshTitleState,
}) {
  const detailRouteType = detailTarget?.type || '';
  const detailRouteSlug = detailTarget?.slug || '';

  useEffect(() => {
    if (!detailRouteType || !detailRouteSlug) return undefined;
    const type = detailRouteType;
    const slug = detailRouteSlug;
    const kindOf = (meta) => (meta?.type === 'series' ? 'series' : 'movie');
    const matches = (meta) => meta && kindOf(meta) === type && slugify(meta.name) === slug;
    if (matches(detail?.meta)) return undefined;
    const known = catalog.find(matches);
    if (known) {
      openDetail({ meta: known, mood: featuredMood }, { push: false });
      return undefined;
    }
    const buckets = [profile.opened, profile.saved, profile.likes];
    for (const bucket of buckets) {
      const hit = Object.entries(bucket || {}).find(([id, value]) => type === kindOf(value) && (slugify(value?.name) === slug || slugify(id) === slug));
      if (!hit) continue;
      const [id, value] = hit;
      openDetail({
        meta: {
          id,
          name: value?.name || id,
          type,
          genres: [],
          poster: value?.poster || `https://images.metahub.space/poster/medium/${id}/img`,
        },
        mood: featuredMood,
      }, { push: false });
      return undefined;
    }
    let cancelled = false;
    fetchCinemetaBySlug(type, slug).then((meta) => {
      if (cancelled || !meta) return;
      openDetail({ meta, mood: featuredMood }, { push: false });
    });
    return () => { cancelled = true; };
  }, [detailRouteType, detailRouteSlug, catalog, profile.opened, profile.saved, profile.likes, featuredMood, openDetail]);

  useEffect(() => {
    const meta = detail?.meta;
    if (!meta) return undefined;
    const known = catalog.find((item) => item.id === meta.id);
    const merged = known
      ? {
        ...meta,
        ...known,
        poster: meta.poster || known.poster,
        description: meta.description || known.description,
        genres: meta.genres?.length ? meta.genres : known.genres,
      }
      : meta;
    const complete = Boolean(merged.poster && merged.description && merged.genres?.length);
    if (complete) {
      if (metaChanged(merged, meta)) openDetail({ meta: merged, mood: detail.mood }, { push: false });
      return undefined;
    }
    let cancelled = false;
    fetchCinemetaTitle(merged).then((full) => {
      if (cancelled || !full) return;
      const next = {
        ...merged,
        ...full,
        poster: merged.poster || full.poster,
        description: merged.description || full.description,
        genres: merged.genres?.length ? merged.genres : full.genres,
        rating: merged.rating || full.rating,
      };
      if (!metaChanged(next, meta)) return;
      openDetail({ meta: next, mood: detail.mood }, { push: false });
    });
    return () => { cancelled = true; };
  }, [detail, catalog, openDetail]);

  useEffect(() => {
    if (!detail?.meta?.id || !stremio) return;
    refreshTitleState(detail.meta);
  }, [detail?.meta?.id, stremio, refreshTitleState]);
}
