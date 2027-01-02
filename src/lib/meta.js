// Compare two title meta objects and decide whether the detail view should
// refresh. Used when a richer version of a title arrives from Cinemeta.
export function metaChanged(next, previous) {
  if (!next || !previous) return true;
  const keys = ['name', 'type', 'year', 'rating', 'runtime', 'runtimeMinutes', 'description', 'poster', 'background', 'logo', 'seasonCount'];
  if (keys.some((key) => (next[key] || '') !== (previous[key] || ''))) return true;
  const nextGenres = next.genres || [];
  const previousGenres = previous.genres || [];
  return nextGenres.length !== previousGenres.length || nextGenres.some((genre, index) => genre !== previousGenres[index]);
}