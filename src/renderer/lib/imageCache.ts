import { useEffect, useState } from 'react';
import { api } from './api';

const cache = new Map<string, string>();

export function useLocalImage(filePath?: string | null): string | null {
  const [src, setSrc] = useState<string | null>(() => {
    if (!filePath) return null;
    return cache.get(filePath) ?? null;
  });

  useEffect(() => {
    let active = true;
    if (!filePath) {
      setSrc(null);
      return;
    }
    const cached = cache.get(filePath);
    if (cached) {
      setSrc(cached);
      return;
    }
    api.capture
      .readImageDataUrl(filePath)
      .then((url) => {
        if (!active) return;
        if (url) cache.set(filePath, url);
        setSrc(url);
      })
      .catch(() => {
        if (active) setSrc(null);
      });
    return () => {
      active = false;
    };
  }, [filePath]);

  return src;
}
