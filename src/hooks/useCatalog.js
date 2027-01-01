import { useEffect, useRef, useState } from 'react';
import { getStartingCatalog, refreshCatalog } from '../lib/catalog.js';

// Starts with the bundled catalog and swaps in a fresh Stremio catalog when it
// finishes loading. `catalogRef` always points at the latest list.
export function useCatalog() {
  const [catalog, setCatalog] = useState(() => getStartingCatalog());
  const [error, setError] = useState('');

  const catalogRef = useRef(catalog);
  catalogRef.current = catalog;

  useEffect(() => {
    let cancelled = false;
    refreshCatalog()
      .then((result) => {
        if (cancelled) return;
        setCatalog(result.items);
        setError(result.error || '');
      })
      .catch((refreshError) => {
        if (!cancelled) setError(refreshError?.message || 'Stremio refresh failed');
      });
    return () => { cancelled = true; };
  }, []);

  return { catalog, catalogRef, catalogError: error };
}
