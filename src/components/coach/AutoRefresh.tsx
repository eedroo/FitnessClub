'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/** Atualiza a página de N em N segundos, só enquanto está aberta e visível (poupa a base de dados). */
export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    if (seconds <= 0) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh();
    }, seconds * 1000);
    const onShow = () => document.visibilityState === 'visible' && router.refresh();
    document.addEventListener('visibilitychange', onShow);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onShow);
    };
  }, [router, seconds]);
  return null;
}
