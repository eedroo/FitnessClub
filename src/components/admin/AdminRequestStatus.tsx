'use client';

import { useState, useTransition } from 'react';
import { setFeatureRequestStatus } from '@/actions/admin';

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
  return (
    <label className="mg-admin__note">
      Estado{' '}
      <select
        className="mg-input"
        value={value}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value as typeof value;
          setValue(next);
          start(async () => void (await setFeatureRequestStatus(id, next)));
        }}
      >
        {OPTIONS.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}
