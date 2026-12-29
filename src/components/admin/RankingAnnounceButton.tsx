'use client';

import { useState, useTransition } from 'react';
import { catchUpRankingWeeks, sendRankingAnnouncement } from '@/actions/admin';
import { Button } from '@/components/ui/Button';
import { useAdminConfirm } from './AdminConfirm';

/** Anúncio do ranking semanal por push (confirmação antes; enviar só uma vez). Área interna, só PT-PT. */
export function RankingAnnounceButton() {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [ask, askSheet] = useAdminConfirm();
  return (
    <div className="mg-admin-form">
      <Button
        variant="ghost"
        loading={pending}
        onClick={() =>
          start(async () => {
            if (!(await ask({ title: 'Anunciar o ranking?', text: 'Vai para todas as pessoas com notificações ligadas, na língua de cada uma. Só se envia uma vez.', action: 'Enviar a todos' }))) return;
            const r = await sendRankingAnnouncement();
            setMsg(r.ok ? `Enviado a ${r.people} pessoa(s), ${r.sent} dispositivo(s).` : r.error);
          })
        }
      >
        Anunciar o ranking semanal
      </Button>
      {msg && <p className="mg-admin__note">{msg}</p>}
      {askSheet}
    </div>
  );
}

/** Fecha as semanas do ranking que ficaram por fechar (grava os pódios; avisa os vencedores da última). */
export function RankingCatchUpButton() {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [ask, askSheet] = useAdminConfirm();
  return (
    <div className="mg-admin-form">
      <Button
        variant="ghost"
        loading={pending}
        onClick={() =>
          start(async () => {
            if (!(await ask({ title: 'Recuperar os pódios?', text: 'Fecha as últimas 4 semanas do ranking e grava os pódios. Os vencedores da semana passada recebem o aviso.', action: 'Recuperar' }))) return;
            const r = await catchUpRankingWeeks();
            setMsg(r.ok ? `Semanas ${r.weeks.join(', ')}: ${r.results} lugar(es) no pódio, ${r.sent} aviso(s) enviados.` : r.error);
          })
        }
      >
        Recuperar pódios das últimas semanas
      </Button>
      {msg && <p className="mg-admin__note">{msg}</p>}
      {askSheet}
    </div>
  );
}
