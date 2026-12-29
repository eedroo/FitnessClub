'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { adminDeleteUser } from '@/actions/admin';
import { Button } from '@/components/ui/Button';
import { useAdminConfirm } from './AdminConfirm';

/** Admin › Utilizador › «Apagar conta»: escreve-se o email para confirmar. Área interna, só PT-PT. */
export function AdminDeleteUser({ userId, email }: { userId: string; email: string }) {
  const router = useRouter();
  const [typed, setTyped] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [ask, askSheet] = useAdminConfirm();
  const matches = typed.trim().toLowerCase() === email.toLowerCase();
  return (
    <form
      className="mg-admin-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!matches) return;
        start(async () => {
          if (!(await ask({ title: 'Apagar a conta?', text: `Apagar de vez a conta ${email}? Não dá para desfazer.`, action: 'Apagar de vez', danger: true }))) return;
          const r = await adminDeleteUser(userId, typed);
          if (!r.ok) return setMsg(r.error);
          router.push('/admin/users');
          router.refresh();
        });
      }}
    >
      <label className="mg-admin-form__field">
        Escreve o email para confirmar
        <input className="mg-input" type="email" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={email} autoComplete="off" />
      </label>
      <div className="mg-admin-form__actions">
        <Button type="submit" variant="danger" disabled={!matches} loading={pending}>
          Apagar conta
        </Button>
      </div>
      {msg && <p className="mg-admin-form__status">{msg}</p>}
      {askSheet}
    </form>
  );
}
