import { useEffect, useMemo, useRef, useState } from 'react';
import { VIEWS } from '../components/Header.jsx';
import { CAST_NAMESPACE } from '../lib/cast.js';
import { initCastSender } from '../lib/castSender.js';

const VIEW_IDS = VIEWS.map((item) => item.id);

export function useCast({ isTv, view, setView, showToast }) {
  const [castAvailable, setCastAvailable] = useState(false);
  const [castConnected, setCastConnected] = useState(false);
  const castRef = useRef(null);
  const castReceiverRef = useRef(null);
  const lastSenderRef = useRef(null);

  useEffect(() => {
    if (isTv) return undefined;
    let cancelled = false;

    const setup = () => {
      if (cancelled || castRef.current) return;
      const sender = initCastSender({
        onSession: (connected) => {
          if (cancelled) return;
          setCastConnected(connected);
        },
        onMessage: (message) => {
          if (message?.type === 'open-stremio' && typeof message.url === 'string' && (message.url.startsWith('stremio://') || message.url.startsWith('https://web.stremio.com/'))) {
            showToast({
              message: `On the TV: ${message.name || 'a title'}. Open it in Stremio here.`,
              action: {
                label: 'Open in Stremio',
                onClick: () => window.open(message.url, '_blank', 'noopener,noreferrer'),
              },
            });
          }
        },
      });
      if (sender) {
        castRef.current = sender;
        setCastAvailable(true);
      }
    };

    if (window.cast?.framework && window.chrome?.cast?.isAvailable) setup();
    else window.addEventListener('cast-api-ready', setup);

    return () => {
      cancelled = true;
      window.removeEventListener('cast-api-ready', setup);
      castRef.current = null;
    };
  }, [isTv, showToast]);

  useEffect(() => {
    if (isTv || !castConnected) return;
    castRef.current?.send({ type: 'set-view', view });
  }, [view, castConnected, isTv]);

  useEffect(() => {
    if (!isTv) return undefined;
    const framework = window.cast?.framework;
    if (!framework?.CastReceiverContext) return undefined;

    let context;
    try {
      context = framework.CastReceiverContext.getInstance();
      const onMessage = (event) => {
        lastSenderRef.current = event.senderId || lastSenderRef.current;
        let message = event.data;
        if (typeof message === 'string') {
          try { message = JSON.parse(message); } catch { return; }
        }
        if (message?.type === 'set-view' && VIEW_IDS.includes(message.view)) {
          setView(message.view);
          window.scrollTo(0, 0);
        } else if (message?.type === 'ping') {
          try { context.sendCustomMessage(CAST_NAMESPACE, event.senderId, { type: 'pong' }); } catch {}
        }
      };

      context.addCustomMessageListener(CAST_NAMESPACE, onMessage);
      castReceiverRef.current = (message) => {
        const senderId = lastSenderRef.current;
        if (!senderId) return false;
        try {
          context.sendCustomMessage(CAST_NAMESPACE, senderId, message);
          return true;
        } catch {
          return false;
        }
      };

      const options = new framework.CastReceiverOptions();
      options.disableIdleTimeout = true;
      options.customNamespaces = {
        ...(options.customNamespaces || {}),
        [CAST_NAMESPACE]: framework.system?.MessageType?.JSON || 'JSON',
      };
      context.start(options);
    } catch (error) {
      console.warn('Moody night Cast receiver could not start:', error);
    }

    return () => {
      castReceiverRef.current = null;
      try { context?.stop?.(); } catch {}
    };
  }, [isTv, setView]);

  const cast = useMemo(() => {
    if (isTv || !castAvailable) return null;
    return {
      available: true,
      connected: castConnected,
      onClick: () => { castRef.current?.requestSession(); },
    };
  }, [isTv, castAvailable, castConnected]);

  return { cast, castReceiverRef };
}
