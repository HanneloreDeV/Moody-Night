// Optional TMDB reviews. Set VITE_TMDB_API_KEY in .env.local (a free TMDB v3
// API key) to show review text on the detail page. Without a key the page
// shows links to the review pages on IMDb and TMDB.
const TMDB_KEY = String(import.meta.env?.VITE_TMDB_API_KEY || '').trim();
const TMDB_BASE = 'https://api.themoviedb.org/3';

export const tmdbEnabled = Boolean(TMDB_KEY);

async function getJson(pathname) {
  const separator = pathname.includes('?') ? '&' : '?';
  const response = await fetch(`${TMDB_BASE}${pathname}${separator}api_key=${encodeURIComponent(TMDB_KEY)}`, {
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    if (response.status === 401) throw new Error('TMDB API key is not valid.');
    throw new Error(`TMDB returned ${response.status}.`);
  }
  return response.json();
}

async function resolveTmdbId(meta, moviedbId) {
  const type = meta.type === 'series' ? 'tv' : 'movie';
  if (moviedbId) return { type, id: moviedbId };
  if (!/^tt\d+$/.test(meta.id || '')) return null;
  const found = await getJson(`/find/${encodeURIComponent(meta.id)}?external_source=imdb_id`);
  const list = type === 'tv' ? found.tv_results : found.movie_results;
  const hit = Array.isArray(list) ? list[0] : null;
  return hit?.id ? { type, id: String(hit.id) } : null;
}

export async function fetchTmdbReviews(meta, moviedbId = '') {
  if (!TMDB_KEY) return { reviews: [], tmdbId: moviedbId || '', type: meta?.type === 'series' ? 'tv' : 'movie', error: '' };
  const type = meta?.type === 'series' ? 'tv' : 'movie';
  try {
    const resolved = await resolveTmdbId(meta, moviedbId);
    if (!resolved) return { reviews: [], tmdbId: moviedbId || '', type, error: 'No TMDB match was found for this title.' };
    const data = await getJson(`/${resolved.type}/${encodeURIComponent(resolved.id)}/reviews?language=en-US&page=1`);
    const reviews = (Array.isArray(data?.results) ? data.results : [])
      .map((review) => ({
        id: review.id,
        author: review.author || 'TMDB member',
        rating: Number.isFinite(Number(review.author_details?.rating)) ? Number(review.author_details.rating) : null,
        date: review.created_at || review.updated_at || '',
        content: String(review.content || '').replace(/\s+/g, ' ').trim(),
        url: review.url || '',
      }))
      .filter((review) => review.content)
      .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || String(b.date).localeCompare(String(a.date)))
      .slice(0, 3);
    return { reviews, tmdbId: resolved.id, type: resolved.type, error: '' };
  } catch (error) {
    return { reviews: [], tmdbId: moviedbId || '', type, error: error?.message || 'Reviews could not load.' };
  }
}

export function tmdbReviewUrl(type, id) {
  if (!id) return '';
  return `https://www.themoviedb.org/${type === 'tv' ? 'tv' : 'movie'}/${id}/reviews`;
}
