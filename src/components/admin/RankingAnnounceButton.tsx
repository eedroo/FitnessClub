'use client';

import { useState, useTransition } from 'react';
import { catchUpRankingWeeks, sendRankingAnnouncement } from '@/actions/admin';
import { Button } from '@/components/ui/Button';

/** Anúncio do ranking semanal por push (confirmação antes; enviar só uma vez). Área interna, só PT-PT. */
export function RankingAnnounceButton() {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="mg-admin-form">
      <Button
        variant="ghost"
        loading={pending}
        onClick={() =>
          start(async () => {
            if (!window.confirm('Enviar o anúncio do ranking a todas as pessoas com notificações? Envia só uma vez.')) return;
            const r = await sendRankingAnnouncement();
            setMsg(r.ok ? `Enviado a ${r.people} pessoa(s), ${r.sent} dispositivo(s).` : r.error);
          })
        }
      >
        Anunciar o ranking semanal
      </Button>
      {msg && <p className="mg-admin__note">{msg}</p>}
    </div>
  );
}

/** Fecha as semanas do ranking que ficaram por fechar (grava os pódios; avisa os vencedores da última). */
export function RankingCatchUpButton() {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="mg-admin-form">
      <Button
        variant="ghost"
        loading={pending}
        onClick={() =>
          start(async () => {
            if (!window.confirm('Fechar as últimas 4 semanas do ranking e gravar os pódios? Os vencedores da semana passada recebem o aviso.')) return;
            const r = await catchUpRankingWeeks();
            setMsg(r.ok ? `Semanas ${r.weeks.join(', ')}: ${r.results} lugar(es) no pódio, ${r.sent} aviso(s) enviados.` : r.error);
          })
        }
      >
        Recuperar pódios das últimas semanas
      </Button>
      {msg && <p className="mg-admin__note">{msg}</p>}
    </div>
  );
}
