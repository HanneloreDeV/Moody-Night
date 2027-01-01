// Shared Cast details. The receiver is receiver.html at this site. To use a
// real Chromecast, register that URL as a Custom Receiver in the Google Cast
// SDK console and set VITE_CAST_APP_ID (or localStorage "moodlight.castAppId").

export const CAST_NAMESPACE = 'urn:x-cast:com.moodlight.app';

export function getCastAppId() {
  const fromEnv = String(import.meta.env?.VITE_CAST_APP_ID || '').trim();
  if (fromEnv) return fromEnv;
  try {
    return String(window.localStorage.getItem('moodlight.castAppId') || '').trim();
  } catch {
    return '';
  }
}

export function receiverUrl() {
  try {
    return new URL('receiver.html', window.location.href).href;
  } catch {
    return 'receiver.html';
  }
}
