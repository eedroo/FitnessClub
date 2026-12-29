'use client';

import { useState, useTransition } from 'react';
import { setFeatureRequestStatus } from '@/actions/admin';
import { useAdminConfirm } from './AdminConfirm';

const OPTIONS = [
  ['NEW', 'Novo'],
  ['PLANNED', 'Planeado'],
  ['DONE', 'Feito'],
  ['DECLINED', 'Recusado'],
] as const;

/** Estado de um pedido de funcionalidade (admin, PT-PT). */
export function AdminRequestStatus({ id, status }: { id: string; status: (typeof OPTIONS)[number][0] }) {
  const [value, setValue] = useState(status);
  const [pending, start] = useTransition();
  const [ask, askSheet] = useAdminConfirm();
  return (
    <>
      <label className="mg-admin__note">
        Estado{' '}
        <select
          className="mg-input"
          value={value}
          disabled={pending}
          onChange={(e) => {
            const next = e.target.value as typeof value;
            setValue(next);
            start(async () => {
              // R85: ao marcar «Feito», pergunta se avisa quem pediu.
              const notify = next === 'DONE' && (await ask({ title: 'Avisar quem pediu?', text: 'A pessoa recebe uma notificação na língua dela a dizer que a ideia já está na app.', action: 'Avisar', cancel: 'Não avisar' }));
              await setFeatureRequestStatus(id, next, notify);
            });
          }}
        >
          {OPTIONS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </label>
      {askSheet}
    </>
  );
}
