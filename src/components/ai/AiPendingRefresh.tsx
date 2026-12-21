'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

/**
 * Enquanto a IA trabalha (job no Inngest), relê a página de 3 em 3 s, até 4 minutos; passados 40 s avisa que está a
 * demorar e que se pode sair (chega uma notificação quando estiver pronto). Aos 3 min sem resposta, o servidor marca
 * o pedido como falhado e a página mostra "Pedir outro". Na fila (R32), relê de 30 em 30 s enquanto a página estiver aberta.
 */
export function AiPendingRefresh({ queued = false }: { queued?: boolean }) {
  const t = useTranslations('ai.program');
  const router = useRouter();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    // Na fila (IA sobrecarregada): a próxima tentativa é daqui a minutos; relê de 30 em 30 s, sem o aviso de demora.
    if (queued) {
      const id = window.setInterval(() => router.refresh(), 30_000);
      return () => window.clearInterval(id);
    }
    const started = Date.now();
    const id = window.setInterval(() => {
      const elapsed = Date.now() - started;
      if (elapsed > 40_000) setSlow(true);
      if (elapsed > 240_000) return window.clearInterval(id);
      router.refresh();
    }, 3000);
    return () => window.clearInterval(id);
  }, [router, queued]);
  return slow ? <p className="mg-ai-wait__text">{t('slow')}</p> : null;
}
