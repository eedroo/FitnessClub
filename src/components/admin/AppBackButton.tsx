'use client';

import { useState, useTransition } from 'react';
import { sendAppBackAnnouncement } from '@/actions/admin';
import { Button } from '@/components/ui/Button';

/** Aviso geral «o app voltou» por push (confirmação antes; não repete dentro de 12 h). Área interna, só PT-PT. */
export function AppBackButton() {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="mg-admin-form">
      <Button
        loading={pending}
        onClick={() =>
          start(async () => {
            if (!window.confirm('Enviar a todas as pessoas com notificações o aviso de que o app voltou a funcionar?')) return;
            const r = await sendAppBackAnnouncement();
            setMsg(r.ok ? `Enviado a ${r.people} pessoa(s), ${r.sent} dispositivo(s).` : r.error);
          })
        }
      >
        Avisar que o app voltou
      </Button>
      {msg && <p className="mg-admin__note">{msg}</p>}
    </div>
  );
}
