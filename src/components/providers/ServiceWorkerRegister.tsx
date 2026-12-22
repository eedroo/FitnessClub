'use client';

import { useEffect } from 'react';

/** Regista /sw.js apenas em produção, e abre a página de um aviso tocado quando o SW não consegue navegar (R36). */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const onMessage = (e: MessageEvent) => {
      const d = e.data as { type?: string; url?: string } | null;
      if (d?.type !== 'fc-navigate' || typeof d.url !== 'string') return;
      const url = new URL(d.url, window.location.origin);
      if (url.origin === window.location.origin) window.location.assign(url.href);
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => {
      // Sem SW a app continua a funcionar; não há nada a mostrar ao utilizador.
    });
  }, []);

  return null;
}
