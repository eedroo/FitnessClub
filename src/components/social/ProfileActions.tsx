'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { answerFriend, blockUser, removeFriend, requestFriend } from '@/actions/social';
import Link from '@/components/ui/Link';
import { Check, MessageCircle, UserPlus } from 'lucide-react';
import type { Relationship } from '@/lib/social/rules';
import { Button } from '@/components/ui/Button';
export { ProfileMenu } from './ProfileMenu';

/**
 * No perfil de outra pessoa, o botão conforme a relação (R48): «Adicionar amigo», «Cancelar pedido», «Aceitar» e
 * «Recusar», «Amigos» ou «Desbloquear». Remover, bloquear e denunciar passaram para «Mais opções» (`ProfileMenu`, no
 * topo). Ao aluno com vínculo ativo, o perfil do coach mostra «Enviar mensagem» (`messageHref`).
 */
export function ProfileActions({ userId, rel, friendshipId, messageHref }: { userId: string; rel: Relationship; friendshipId: string | null; messageHref?: string | null }) {
  const t = useTranslations('social.profile');
  const te = useTranslations();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, confirm?: string) =>
    start(async () => {
      if (confirm && !window.confirm(confirm)) return;
      const res = await fn();
      if (!res.ok && res.error) return setError(te(res.error));
      router.refresh();
    });
  if (rel === 'self') return null;
  return (
    <div className="mg-profile-actions">
      {messageHref && rel !== 'blocked' ? (
        <Link href={messageHref} className="mg-btn mg-btn--primary mg-btn--block">
          <MessageCircle size={18} aria-hidden="true" /> {t('message')}
        </Link>
      ) : null}
      {!messageHref && rel === 'none' && (
        <Button block loading={pending} onClick={() => run(() => requestFriend(userId))}>
          <UserPlus size={18} aria-hidden="true" /> {t('add')}
        </Button>
      )}
      {rel === 'outgoing' && (
        <Button variant="ghost" loading={pending} onClick={() => run(() => removeFriend(userId))}>
          {t('cancel')}
        </Button>
      )}
      {rel === 'incoming' && friendshipId && (
        <>
          <Button loading={pending} onClick={() => run(() => answerFriend(friendshipId, true))}>
            {t('accept')}
          </Button>
          <Button variant="ghost" disabled={pending} onClick={() => run(() => answerFriend(friendshipId, false))}>
            {t('decline')}
          </Button>
        </>
      )}
      {!messageHref && rel === 'friends' && (
        <span className="mg-btn mg-btn--subtle mg-btn--block mg-profile-actions__state">
          <Check size={18} aria-hidden="true" /> {t('friends')}
        </span>
      )}
      {rel === 'blocked' && (
        <Button block variant="ghost" loading={pending} onClick={() => run(() => blockUser(userId, false))}>
          {t('unblock')}
        </Button>
      )}
      {error && (
        <p className="mg-set-input__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
