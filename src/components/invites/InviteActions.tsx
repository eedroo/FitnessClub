'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { askToJoin, cancelInvite, decideRequest, leaveInvite } from '@/actions/invites';
import { Button } from '@/components/ui/Button';
import { ActionMenu } from '@/components/ui/ActionMenu';
import type { InviteBlock, InviteButton } from '@/lib/social/invite-view';
import { InviteAnswer } from './InviteAnswer';

/**
 * R70 — O botão principal do treino aberto, conforme o estado (`inviteAction` em `src/lib/social/invite-view.ts`):
 * «Vou» e «Não posso», «Quero ir», «Retirar o pedido» ou «Já não vou» (à vista, não no menu). Cancelado, passado
 * ou cheio: diz porquê, sem botão. O anfitrião cancela no «…» (`InviteMenu`).
 */
export function InviteActions({ inviteId, title, button, block }: { inviteId: string; title: string; button: InviteButton; block: InviteBlock }) {
  const t = useTranslations('invites.actions');
  const ti = useTranslations('invites');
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
  if (block) return <p className="mg-invite-block">{ti(`block.${block}`)}</p>;
  if (!button) return null;
  return (
    <div className="mg-body-cta mg-invite-cta">
      {button === 'answer' ? (
        <InviteAnswer inviteId={inviteId} title={title} block />
      ) : button === 'leave' ? (
        <Button variant="ghost" block loading={pending} onClick={() => run(() => leaveInvite(inviteId))}>
          {t('leave')}
        </Button>
      ) : button === 'withdraw' ? (
        <Button variant="ghost" block loading={pending} onClick={() => run(() => leaveInvite(inviteId))}>
          {t('withdraw')}
        </Button>
      ) : (
        <Button block loading={pending} onClick={() => run(() => askToJoin(inviteId))}>
          {t('ask')}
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

/** R70 — «…» do treino aberto: só «Cancelar o treino», só para o anfitrião, com a confirmação de sempre. */
export function InviteMenu({ inviteId }: { inviteId: string }) {
  const t = useTranslations('invites.actions');
  const router = useRouter();
  return (
    <ActionMenu
      label={t('menu')}
      items={[
        {
          key: 'cancel',
          label: t('cancel'),
          danger: true,
          onSelect: async () => {
            if (!window.confirm(t('cancelConfirm'))) return;
            const res = await cancelInvite(inviteId);
            if (res.ok) router.refresh();
          },
        },
      ]}
    />
  );
}

/** O anfitrião aceita ou recusa um pedido. */
export function RequestButtons({ inviteId, userId, full = false }: { inviteId: string; userId: string; full?: boolean }) {
  const t = useTranslations('invites.actions');
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (accept: boolean) =>
    start(async () => {
      await decideRequest(inviteId, userId, accept);
      router.refresh();
    });
  return (
    <span className="mg-profile-actions">
      {/* R70: cheio, não se aceita mais ninguém (o servidor também recusa). */}
      <Button loading={pending} disabled={full} onClick={() => go(true)}>
        {t('approve')}
      </Button>
      <Button variant="ghost" disabled={pending} onClick={() => go(false)}>
        {t('reject')}
      </Button>
    </span>
  );
}
