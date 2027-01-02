// URL helpers and the route table. Every page the app can show is listed in
// ROUTES. The hash decides which route is active, so no component has to check
// the view name by hand.
export function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function detailHref(meta, from = 'home') {
  const kind = meta?.type === 'series' ? 'series' : 'movie';
  const slug = slugify(meta?.name) || encodeURIComponent(meta?.id || '');
  const href = `#/${kind}/${slug}`;
  return isView(from) && from !== 'home' ? `${href}?from=${encodeURIComponent(from)}` : href;
}

export function viewHref(view) {
  return view === 'home' ? '#/' : `#/${view}`;
}

function pathOf(hash = globalThis.location?.hash || '') {
  return String(hash || '').replace(/^#\/?/, '').split(/[?]/)[0];
}

function queryOf(hash = globalThis.location?.hash || '') {
  const query = String(hash || '').split('?').slice(1).join('?').split('#')[0];
  return new URLSearchParams(query);
}

// Route table: path pattern -> page. `view` is the nav item that stays active.
// Detail URLs can use `?from=` to retain the originating view when shared or reloaded.
export const ROUTES = [
  { name: 'home', pattern: [], view: 'home', page: 'rows' },
  { name: 'movies', pattern: ['movies'], view: 'movies', page: 'browse' },
  { name: 'series', pattern: ['series'], view: 'series', page: 'browse' },
  { name: 'saved', pattern: ['saved'], view: 'saved', page: 'saved' },
  { name: 'together', pattern: ['together'], view: 'together', page: 'together' },
  { name: 'movie', pattern: ['movie', ':slug'], view: 'home', page: 'detail', type: 'movie' },
  { name: 'seriesTitle', pattern: ['series', ':slug'], view: 'home', page: 'detail', type: 'series' },
];

function isView(view) {
  return ROUTES.some((route) => route.page !== 'detail' && route.view === view);
}

export function matchRoute(hash = globalThis.location?.hash || '') {
  const segments = pathOf(hash).split('/').filter(Boolean);
  const from = queryOf(hash).get('from');
  for (const route of ROUTES) {
    if (route.pattern.length !== segments.length) continue;
    const params = {};
    let ok = true;
    for (let i = 0; i < route.pattern.length; i += 1) {
      const part = route.pattern[i];
      if (part.startsWith(':')) params[part.slice(1)] = segments[i];
      else if (part !== segments[i]) { ok = false; break; }
    }
    if (!ok) continue;
    const match = {
      name: route.name,
      view: route.page === 'detail' && isView(from) ? from : route.view,
      page: route.page,
    };
    if (route.type) {
      let slug = params.slug || '';
      try {
        slug = decodeURIComponent(slug);
      } catch {
      }
      match.type = route.type;
      match.slug = slug;
    }
    return match;
  }
  return { name: 'home', view: 'home', page: 'rows' };
}

export function parseDetailHash(hash = globalThis.location?.hash || '') {
  const route = matchRoute(hash);
  return route.page === 'detail' ? { type: route.type, slug: route.slug } : null;
}
