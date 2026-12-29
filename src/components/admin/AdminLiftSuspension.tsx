'use client';

import { useTransition } from 'react';
import { liftSuspension } from '@/actions/admin';
import { Button } from '@/components/ui/Button';
import { useAdminConfirm } from './AdminConfirm';

/** R85 — Levantar a suspensão da comunidade antes do fim (na ficha). */
export function AdminLiftSuspension({ userId }: { userId: string }) {
  const [pending, start] = useTransition();
  const [confirm, sheet] = useAdminConfirm();
  return (
    <>
      <Button
        variant="ghost"
        loading={pending}
        onClick={() =>
          start(async () => {
            if (await confirm({ title: 'Levantar a suspensão?', text: 'A pessoa volta a poder publicar, comentar, gostar, convidar e entrar no ranking.', action: 'Levantar' })) await liftSuspension(userId);
          })
        }
      >
        Levantar a suspensão
      </Button>
      {sheet}
    </>
  );
}
