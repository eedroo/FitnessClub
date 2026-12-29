'use client';

import { useState, useTransition } from 'react';
import { sendAppBackAnnouncement, sendNewLookAnnouncement } from '@/actions/admin';
import { Button } from '@/components/ui/Button';
import { useAdminConfirm } from './AdminConfirm';

/** Aviso geral «o app voltou» por push (confirmação antes; não repete dentro de 12 h). Área interna, só PT-PT. */
export function AppBackButton() {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [ask, askSheet] = useAdminConfirm();
  return (
    <div className="mg-admin-form">
      <Button
        loading={pending}
        onClick={() =>
          start(async () => {
            if (!(await ask({ title: 'Avisar que a app voltou?', text: 'Vai para todas as pessoas com notificações ligadas, na língua de cada uma. Não repete dentro de 12 horas.', action: 'Enviar a todos' }))) return;
            const r = await sendAppBackAnnouncement();
            setMsg(r.ok ? `Enviado a ${r.people} pessoa(s), ${r.sent} dispositivo(s).` : r.error);
          })
        }
      >
        Avisar que o app voltou
      </Button>
      {msg && <p className="mg-admin__note">{msg}</p>}
      {askSheet}
    </div>
  );
}

/** Anúncio «ganhámos uma cara nova» (1.2) por push, uma única vez (confirmação antes). Área interna, só PT-PT. */
export function NewLookButton() {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [ask, askSheet] = useAdminConfirm();
  return (
    <div className="mg-admin-form">
      <Button
        loading={pending}
        onClick={() =>
          start(async () => {
            if (!(await ask({ title: 'Anunciar o visual novo?', text: 'Vai para todas as pessoas com notificações ligadas, na língua de cada uma. Só se envia uma vez.', action: 'Enviar a todos' }))) return;
            const r = await sendNewLookAnnouncement();
            setMsg(r.ok ? `Enviado a ${r.people} pessoa(s), ${r.sent} dispositivo(s).` : r.error);
          })
        }
      >
        Anunciar o visual novo
      </Button>
      {msg && <p className="mg-admin__note">{msg}</p>}
      {askSheet}
    </div>
  );
}
