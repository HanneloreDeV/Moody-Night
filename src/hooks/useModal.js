import { useEffect, useRef } from 'react';

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

// Shared dialog behavior: move focus inside, keep Tab inside, close on Escape
// and give focus back to the previous element when the dialog closes.
// Pass null as onClose to turn off Escape closing.
export function useModal(onClose) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const previous = document.activeElement;
    const node = ref.current;

    function focusFirst() {
      const target = node?.querySelector('[data-autofocus="true"]')
        || node?.querySelector('button:not([disabled]), a[href]');
      target?.focus({ preventScroll: true });
    }
    focusFirst();

    function onKeyDown(event) {
      if (event.key === 'Escape' && closeRef.current) {
        event.preventDefault();
        event.stopPropagation();
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab' || !node) return;

      const items = [...node.querySelectorAll(FOCUSABLE)]
        .filter((element) => element.getClientRects().length > 0);
      if (!items.length) return;

      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const outside = !node.contains(active);
      if (event.shiftKey && (active === first || outside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || outside)) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      if (previous?.focus && document.contains(previous)) previous.focus({ preventScroll: true });
    };
  }, []);

  return ref;
}
