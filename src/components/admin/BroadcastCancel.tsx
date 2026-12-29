'use client';

import { useTransition } from 'react';
import { cancelBroadcast } from '@/actions/admin';
import { Button } from '@/components/ui/Button';
import { useAdminConfirm } from './AdminConfirm';

/** R85 — Cancelar um aviso marcado (antes da hora). */
export function BroadcastCancel({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [confirm, sheet] = useAdminConfirm();
  return (
    <>
      <Button
        variant="ghost"
        loading={pending}
        onClick={() =>
          start(async () => {
            if (await confirm({ title: 'Cancelar este aviso?', text: 'Não sai à hora marcada. O texto fica no histórico.', action: 'Cancelar aviso', cancel: 'Manter', danger: true })) await cancelBroadcast(id);
          })
        }
      >
        Cancelar
      </Button>
      {sheet}
    </>
  );
}
