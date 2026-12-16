import { useEffect, useState } from 'react';

const BUILD_TIME_KEY =
  (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';

let cachedRuntimeKey: string | null = BUILD_TIME_KEY || null;
let inflightConfigPromise: Promise<string> | null = null;

async function fetchRuntimeMapsKey(): Promise<string> {
  if (cachedRuntimeKey !== null) return cachedRuntimeKey;
  if (!inflightConfigPromise) {
    inflightConfigPromise = fetch('/api/public/config')
      .then((res) => (res.ok ? res.json() : {}))
      .then((data: { googleMapsApiKey?: string }) => {
        const key = (data.googleMapsApiKey || '').trim();
        cachedRuntimeKey = key;
        return key;
      })
      .catch(() => {
        cachedRuntimeKey = '';
        return '';
      });
  }
  return inflightConfigPromise;
}

export function useGoogleMapsKey(): { apiKey: string; loading: boolean } {
  const [apiKey, setApiKey] = useState<string>(() => cachedRuntimeKey || '');
  const [loading, setLoading] = useState<boolean>(() => cachedRuntimeKey === null);

  useEffect(() => {
    if (cachedRuntimeKey !== null) {
      setApiKey(cachedRuntimeKey);
      setLoading(false);
      return;
    }

    let active = true;
    fetchRuntimeMapsKey().then((resolved) => {
      if (!active) return;
      setApiKey(resolved);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  return { apiKey, loading };
}
