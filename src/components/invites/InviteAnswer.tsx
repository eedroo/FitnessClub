'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { answerInvite } from '@/actions/invites';

/** R70 — «Vou» e «Não posso» num convite, na lista e no treino aberto (a mesma ação de antes). */
export function InviteAnswer({ inviteId, title, block = false }: { inviteId: string; title: string; block?: boolean }) {
  const t = useTranslations('invites.actions');
  const te = useTranslations();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const go = (going: boolean) =>
    start(async () => {
      const res = await answerInvite(inviteId, going);
      if (!res.ok) return setError(te(res.error ?? 'common.errors.generic'));
      router.refresh();
    });
  return (
    <div className={block ? 'mg-invites__answer mg-invites__answer--block' : 'mg-invites__answer'}>
      <button type="button" className="mg-btn mg-btn--primary" disabled={pending} aria-label={t('acceptAria', { title })} onClick={() => go(true)}>
        {t('accept')}
      </button>
      <button type="button" className="mg-btn mg-btn--ghost" disabled={pending} aria-label={t('declineAria', { title })} onClick={() => go(false)}>
        {t('decline')}
      </button>
      {error && (
        <p className="mg-set-input__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
