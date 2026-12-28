'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { resolveCoachPlanRequest } from '@/actions/admin';
import { Button } from '@/components/ui/Button';

export interface AdminCoachPlanRequest {
  userId: string;
  name: string;
  email: string;
  when: string;
  paid: boolean; // já tem o plano pago de coach: falta-lhe só o Premium
}

/** Admin › Coaches › «Pedidos de plano pago» (R67): ativar ou recusar cada pedido. Área interna, só PT-PT. */
export function AdminCoachPlanRequests({ requests }: { requests: AdminCoachPlanRequest[] }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (id: string, activate: boolean) =>
    start(async () => {
      const r = await resolveCoachPlanRequest(id, activate);
      setMsg(r.ok ? (activate ? 'Plano pago ativo. O coach foi avisado.' : 'Pedido recusado.') : r.error);
      router.refresh();
    });
  return (
    <div className="mg-admin-form">
      <p className="mg-admin__note">Ativar liga o plano pago de coach e o Premium da conta.</p>
      {requests.map((r) => (
        <div key={r.userId} className="mg-admin-row">
          <span>
            {r.name}{' '}
            <span className="mg-admin__note">
              {r.email} · {r.when}
              {r.paid ? ' · já tem o plano de coach, falta o Premium' : ''}
            </span>
          </span>
          <span className="mg-admin-form__actions">
            <Button disabled={pending} onClick={() => run(r.userId, true)}>
              Ativar
            </Button>
            <Button variant="ghost" disabled={pending} onClick={() => run(r.userId, false)}>
              Recusar
            </Button>
          </span>
        </div>
      ))}
      {msg && (
        <p className="mg-admin-form__status" role="status">
          {msg}
        </p>
      )}
    </div>
  );
}
