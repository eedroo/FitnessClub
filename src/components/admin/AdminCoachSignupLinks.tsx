'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createCoachSignupLink, revokeCoachSignupLink } from '@/actions/admin';
import { Button } from '@/components/ui/Button';

export interface AdminSignupInvite {
  id: string;
  note: string | null;
  url: string;
  state: string; // «Por usar», «Usado por …», «Revogado»
  open: boolean;
}

/** Admin › Coaches › «Convidar coach»: criar um link por pessoa (com nota), copiar e revogar. Área interna, só PT-PT. */
export function AdminCoachSignupLinks({ invites }: { invites: AdminSignupInvite[] }) {
  const router = useRouter();
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const copy = (url: string) => navigator.clipboard?.writeText(url).then(() => setMsg('Link copiado.')).catch(() => setMsg(url));
  return (
    <div className="mg-admin-form">
      <form
        className="mg-admin-form__actions"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await createCoachSignupLink(note);
            if (!r.ok) return setMsg(r.error);
            setNote('');
            await copy(r.url);
            router.refresh();
          });
        }}
      >
        <input className="mg-input" value={note} maxLength={80} onChange={(e) => setNote(e.target.value)} placeholder="Para quem (ex.: Ana, PT Lisboa)" aria-label="Para quem é o convite" />
        <Button type="submit" loading={pending}>
          Criar link
        </Button>
      </form>
      {msg && <p className="mg-admin-form__status">{msg}</p>}
      {invites.length > 0 && (
        <div>
          {invites.map((i) => (
            <div key={i.id} className="mg-admin-row">
              <span>
                {i.note || 'Sem nota'} · <span className="mg-admin__note">{i.state}</span>
              </span>
              {i.open && (
                <span className="mg-admin-form__actions">
                  <Button variant="ghost" disabled={pending} onClick={() => copy(i.url)}>
                    Copiar link
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={pending}
                    onClick={() =>
                      window.confirm('Revogar este convite? O link deixa de funcionar.') &&
                      start(async () => {
                        const r = await revokeCoachSignupLink(i.id);
                        setMsg(r.ok ? 'Convite revogado.' : r.error);
                        router.refresh();
                      })
                    }
                  >
                    Revogar
                  </Button>
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
