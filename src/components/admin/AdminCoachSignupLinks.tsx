'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createCoachSignupLink, revokeCoachSignupLink } from '@/actions/admin';
import { Button } from '@/components/ui/Button';
import { useAdminConfirm } from './AdminConfirm';

export interface AdminSignupInvite {
  id: string;
  name: string | null; // aparece na página do convite
  note: string | null;
  url: string;
  state: string; // «Por usar», «Usado por …», «Revogado»
  open: boolean;
}

/** Admin › Coaches › «Convidar coach»: criar um link por pessoa (com o nome, que aparece na página, e uma nota), copiar e revogar. Área interna, só PT-PT. */
/** R83: `mode` separa o formulário (no «+» dos coaches) das listas (por usar; usados e revogados). Por omissão, tudo. */
export function AdminCoachSignupLinks({ invites, mode = 'all' }: { invites: AdminSignupInvite[]; mode?: 'all' | 'create' | 'list' }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [ask, askSheet] = useAdminConfirm();
  const copy = (url: string) => navigator.clipboard?.writeText(url).then(() => setMsg('Link copiado.')).catch(() => setMsg(url));
  return (
    <div className="mg-admin-form">
      {mode !== 'list' && (
        <form
        className="mg-admin-form__actions"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await createCoachSignupLink(note, name);
            if (!r.ok) return setMsg(r.error);
            setName('');
            setNote('');
            await copy(r.url);
            router.refresh();
          });
        }}
      >
        <input className="mg-input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Nome (aparece na página)" aria-label="Nome da pessoa, que aparece na página do convite" />
        <input className="mg-input" value={note} maxLength={80} onChange={(e) => setNote(e.target.value)} placeholder="Nota só para ti (ex.: PT em Lisboa)" aria-label="Nota interna, que só tu vês" />
        <Button type="submit" loading={pending}>
          Criar link
        </Button>
        </form>
      )}
      {msg && <p className="mg-admin-form__status">{msg}</p>}
      {mode !== 'create' && invites.length === 0 && <p className="mg-admin__note">Nenhum convite aqui.</p>}
      {mode !== 'create' && invites.length > 0 && (
        <div>
          {invites.map((i) => (
            <div key={i.id} className="mg-admin-row">
              <span>
                {[i.name, i.note].filter(Boolean).join(' · ') || 'Sem nome'} · <span className="mg-admin__note">{i.state}</span>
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
                      start(async () => {
                        if (!(await ask({ title: 'Revogar este convite?', text: 'O link deixa de funcionar.', action: 'Revogar', danger: true }))) return;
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
      {askSheet}
    </div>
  );
}
