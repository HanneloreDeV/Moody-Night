// Bridge to the Android TV app. The app exposes window.MoodyTV.openStremio(url)
// and opens the Stremio TV app on the same TV.

export function hasTvBridge() {
  return typeof window !== 'undefined' && typeof window.MoodyTV?.openStremio === 'function';
}

export function openStremioOnTv(url) {
  if (!hasTvBridge()) return false;
  try {
    window.MoodyTV.openStremio(url);
    return true;
  } catch {
    return false;
  }
}
