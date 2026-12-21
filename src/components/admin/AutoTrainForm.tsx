'use client';

import { useState, useTransition } from 'react';
import { autoTrainAction } from '@/actions/admin';
import { Button } from '@/components/ui/Button';

/** Contas de teste com treinos automáticos: marcar pelo email, «Treinar agora» e desmarcar. Área interna, só PT-PT. */
export function AutoTrainForm({ accounts }: { accounts: { id: string; label: string; meta: string }[] }) {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (action: 'add' | 'remove' | 'run', target?: string) =>
    start(async () => {
      const r = await autoTrainAction(action, target);
      setMsg(r.ok ? r.message : r.error);
      if (r.ok && action === 'add') setEmail('');
    });
  return (
    <div className="mg-admin-form">
      {accounts.length > 0 && (
        <div>
          {accounts.map((a) => (
            <div key={a.id} className="mg-admin-row">
              <span>
                {a.label} · <span className="mg-admin__note">{a.meta}</span>
              </span>
              <Button variant="ghost" disabled={pending} onClick={() => run('remove', a.id)}>
                Desmarcar
              </Button>
            </div>
          ))}
        </div>
      )}
      <form
        className="mg-admin-form__actions"
        onSubmit={(e) => {
          e.preventDefault();
          run('add', email);
        }}
      >
        <input className="mg-input" type="email" required placeholder="email da conta de teste" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email da conta de teste" />
        <Button type="submit" variant="ghost" disabled={pending}>
          Marcar
        </Button>
      </form>
      {accounts.length > 0 && (
        <Button className="mg-btn--body" loading={pending} onClick={() => run('run')}>
          Treinar agora
        </Button>
      )}
      {msg && <p className="mg-admin-form__status">{msg}</p>}
    </div>
  );
}
