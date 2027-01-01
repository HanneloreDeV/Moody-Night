import { useCallback, useEffect, useRef, useState } from 'react';

export function useToast() {
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);
  const toastRef = useRef(null);
  toastRef.current = toast;

  const hideToast = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast(null);
  }, []);

  const showToast = useCallback((input) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const next = typeof input === 'string' ? { message: input } : input;
    setToast({ ...next, id: Date.now() });
    timerRef.current = setTimeout(() => setToast(null), next.action ? 9000 : 5200);
  }, []);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const runToastAction = useCallback(() => {
    const action = toastRef.current?.action;
    action?.onClick?.();
    hideToast();
  }, [hideToast]);

  return { toast, showToast, hideToast, runToastAction };
}
