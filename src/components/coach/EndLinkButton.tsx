'use client';

import { finishFlow, leaveDeleted } from '@/lib/go-back';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { endCoachLink } from '@/actions/coach';
import { Button } from '@/components/ui/Button';

/** Terminar a ligação (aluno ou coach), com confirmação que explica o que acontece. `subtle`: botão discreto (perfil do coach). */
export function EndLinkButton({ linkId, side, name, subtle = false, afterHref, leavePrefix }: { linkId: string; side: 'student' | 'coach'; name: string; subtle?: boolean; afterHref?: string; /** R59: páginas que deixam de abrir (a ficha do aluno) saem do ‹. */ leavePrefix?: string }) {
  const t = useTranslations('coach.end');
  const te = useTranslations();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <Button
        variant={subtle ? 'ghost' : 'danger'}
        loading={pending}
        onClick={() => {
          if (!window.confirm(t(`confirm.${side}`, { name }))) return;
          start(async () => {
            const res = await endCoachLink(linkId);
            if (!res.ok) return setError(te(res.error));
            if (afterHref && leavePrefix) return leaveDeleted(router, leavePrefix, afterHref);
            if (afterHref) finishFlow(router, afterHref);
            router.refresh();
          });
        }}
      >
        {t('button')}
      </Button>
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
