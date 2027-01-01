import { CAST_NAMESPACE, getCastAppId } from './cast.js';

// Loads the Google Cast sender framework. Returns nothing when no app ID is
// configured, so the normal web app works without Cast.
export function initCastSender({ onSession, onMessage }) {
  const appId = getCastAppId();
  const castFramework = window.cast?.framework;
  const chromeCast = window.chrome?.cast;
  if (!appId || !castFramework || !chromeCast?.isAvailable) return null;

  let context;
  try {
    context = castFramework.CastContext.getInstance();
    context.setOptions({
      receiverApplicationId: appId,
      autoJoinPolicy: chromeCast.AutoJoinPolicy.ORIGIN_SCOPED,
      androidReceiverCompatible: true,
    });
  } catch (error) {
    console.warn('Moody night could not start Cast support:', error.message);
    return null;
  }

  let session = null;
  const SessionState = castFramework.SessionState;
  const EventType = castFramework.CastContextEventType;

  function handleSession(event) {
    if (event.sessionState === SessionState.SESSION_STARTED || event.sessionState === SessionState.SESSION_RESUMED) {
      session = context.getSession();
      session?.addMessageListener(CAST_NAMESPACE, (_namespace, message) => onMessage?.(message));
      onSession?.(true, session);
    } else if (event.sessionState === SessionState.SESSION_ENDED || event.sessionState === SessionState.SESSION_STOPPED) {
      session = null;
      onSession?.(false, null);
    }
  }

  context.addEventListener(EventType.SESSION_STATE_CHANGED, handleSession);

  if (context.getSession?.()) {
    session = context.getSession();
    session.addMessageListener(CAST_NAMESPACE, (_namespace, message) => onMessage?.(message));
    onSession?.(true, session);
  }

  return {
    requestSession: async () => {
      try {
        await context.requestSession();
      } catch (error) {
        if (error?.code !== 'cancel') console.warn('Cast request was not completed:', error?.description || error);
      }
    },
    send: async (message) => {
      const active = context.getSession();
      if (!active) return false;
      try {
        await active.sendMessage(CAST_NAMESPACE, message);
        return true;
      } catch (error) {
        console.warn('Could not send a message to the TV:', error?.description || error);
        return false;
      }
    },
    endSession: async () => {
      try {
        await context.endSession(true);
      } catch {
      }
    },
  };
}
