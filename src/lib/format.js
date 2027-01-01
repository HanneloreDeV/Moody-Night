export function stremioUrl(meta) {
  const type = meta.type === 'series' ? 'series' : 'movie';
  return `https://web.stremio.com/#/metadetails/${type}/${encodeURIComponent(meta.id)}`;
}

export function stremioAppUrl(meta) {
  const type = meta.type === 'series' ? 'series' : 'movie';
  return `stremio:///detail/${type}/${encodeURIComponent(meta.id)}`;
}

export function formatRuntime(minutes) {
  if (!minutes || !Number.isFinite(Number(minutes))) return '';
  const total = Math.round(Number(minutes));
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (!hours) return `${mins} min`;
  if (!mins) return `${hours} h`;
  return `${hours} h ${mins} min`;
}

export function runtimeLabel(meta) {
  if (!meta) return '';
  const minutes = Number(meta.runtimeMinutes);
  if (minutes > 0) return formatRuntime(minutes);
  return meta.runtime || '';
}

export function lengthLine(meta) {
  if (!meta) return '';
  if (meta.type === 'series') {
    const count = Number(meta.seasonCount);
    if (count > 0) return `${count} ${count === 1 ? 'season' : 'seasons'}`;
    return meta.year ? `Series · ${meta.year}` : 'Series';
  }
  const runtime = runtimeLabel(meta);
  return runtime || meta.year || 'Movie';
}

export function metaLine(meta) {
  const pieces = [];
  if (meta.year) pieces.push(meta.year);
  if (meta.type === 'series') pieces.push('Series');
  else if (runtimeLabel(meta)) pieces.push(runtimeLabel(meta));
  if (meta.rating) pieces.push(`IMDb ${Number(meta.rating).toFixed(1)}`);
  return pieces.join(' · ');
}

export function ratingText(meta) {
  return meta?.rating ? Number(meta.rating).toFixed(1) : '';
}

export function listPhrase(items) {
  if (!items.length) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

const CARD_GRADIENTS = [
  'linear-gradient(160deg,var(--mood-cosy-a),var(--purple))',
  'linear-gradient(160deg,var(--mood-think-a),var(--fallback-blue-to))',
  'linear-gradient(160deg,var(--mood-laugh-a),var(--fallback-gold-to))',
  'linear-gradient(160deg,var(--mood-thrills-a),var(--fallback-mint-to))',
  'linear-gradient(160deg,var(--mood-scare-a),var(--fallback-lilac-to))',
  'linear-gradient(160deg,var(--mood-laugh-b),var(--fallback-peach-to))',
];

export function fallbackGradient(id = '') {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return CARD_GRADIENTS[hash % CARD_GRADIENTS.length];
}

export function largerPoster(url) {
  return (url || '').replace(/\/small\//, '/medium/');
}

export function largerBackground(url) {
  return (url || '').replace(/\/(small|medium)\//, '/large/');
}
