'use client';

import { useState, useTransition } from 'react';
import { sendTestEmail, setResetMode } from '@/actions/admin';
import { Button } from '@/components/ui/Button';
import { useAdminConfirm } from './AdminConfirm';

/**
 * Como chega a recuperação de palavra-passe (R45): pedido no admin (manual) ou email (Resend). O teste manda um email
 * ao próprio admin e mostra o erro exacto do Resend, para só ligar o email quando ele entrega. Área interna, só PT-PT.
 */
export function AdminResetMode({ mode, configured }: { mode: 'manual' | 'email'; configured: boolean }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [ask, askSheet] = useAdminConfirm();
  return (
    <div className="mg-admin-form">
      <p className="mg-admin__note">
        Variáveis do Resend na Vercel: {configured ? 'preenchidas' : 'em falta'}. Modo atual:{' '}
        <strong>{mode === 'email' ? 'email (Resend)' : 'manual (pedidos chegam aqui)'}</strong>.
      </p>
      <div className="mg-form__row">
        <Button
          variant="subtle"
          loading={pending}
          disabled={!configured}
          onClick={() =>
            start(async () => {
              const r = await sendTestEmail();
              setMsg(r.ok ? `Enviado para ${r.to}. Se chegar (vê também o spam), podes ligar o email.` : `O Resend recusou: ${r.error}`);
            })
          }
        >
          Enviar email de teste
        </Button>
        {mode === 'manual' ? (
          <Button
            variant="ghost"
            disabled={!configured || pending}
            onClick={() =>
              start(async () => {
                if (!(await ask({ title: 'Passar a recuperação para email?', text: 'Só faz sentido se o email de teste chegou. Vale logo para toda a gente que pedir uma nova palavra-passe.', action: 'Usar email' }))) return;
                const r = await setResetMode('email');
                if (!r.ok) setMsg(r.error);
              })
            }
          >
            Usar email
          </Button>
        ) : (
          <Button
            variant="ghost"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await setResetMode('manual');
                if (!r.ok) setMsg(r.error);
              })
            }
          >
            Voltar ao manual
          </Button>
        )}
      </div>
      {msg && <p className="mg-admin__note">{msg}</p>}
      {askSheet}
    </div>
  );
}
