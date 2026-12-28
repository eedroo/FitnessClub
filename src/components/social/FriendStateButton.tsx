'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { answerFriend, removeFriend, requestFriend } from '@/actions/social';
import type { FriendState } from '@/lib/social/friend-state';

/**
 * R69 — O botão de uma pessoa nos resultados: «Adicionar», «Responder» (aceitar e recusar na linha), «Pedido enviado»
 * (cancelar com confirmação) ou «Amigos». Usa as mesmas ações do perfil.
 */
export function FriendStateButton({ userId, name, state: initial }: { userId: string; name: string; state: FriendState }) {
  const t = useTranslations('social.friendsPage');
  const router = useRouter();
  const [state, setState] = useState(initial);
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean }>, next: FriendState) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        setState(next);
        setOpen(false);
        router.refresh();
      }
    });
  if (state.kind === 'friends') return <span className="mg-friends__state">{t('stateFriends')}</span>;
  if (state.kind === 'outgoing')
    return (
      <button type="button" className="mg-btn mg-btn--ghost mg-friends__btn" disabled={pending} aria-label={t('cancelAria', { name })} onClick={() => window.confirm(t('cancelConfirm', { name })) && run(() => removeFriend(userId), { kind: 'none' })}>
        {t('stateSent')}
      </button>
    );
  if (state.kind === 'incoming')
    return open ? (
      <span className="mg-friends__answer">
        <button type="button" className="mg-btn mg-btn--primary mg-friends__btn" disabled={pending} onClick={() => run(() => answerFriend(state.friendshipId, true), { kind: 'friends' })}>
          {t('accept')}
        </button>
        <button type="button" className="mg-btn mg-btn--ghost mg-friends__btn" disabled={pending} onClick={() => run(() => answerFriend(state.friendshipId, false), { kind: 'none' })}>
          {t('decline')}
        </button>
      </span>
    ) : (
      <button type="button" className="mg-btn mg-btn--ghost mg-friends__btn" aria-expanded={false} aria-label={t('answerAria', { name })} onClick={() => setOpen(true)}>
        {t('answer')}
      </button>
    );
  return (
    <button type="button" className="mg-btn mg-btn--primary mg-friends__btn" disabled={pending} aria-label={t('addAria', { name })} onClick={() => run(() => requestFriend(userId), { kind: 'outgoing' })}>
      {t('add')}
    </button>
  );
}
