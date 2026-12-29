'use client';

import { useState, useTransition } from 'react';
import { createManualResetLink, dismissManualReset, pushManualResetLink } from '@/actions/admin';
import { Button } from '@/components/ui/Button';
import { useAdminConfirm } from './AdminConfirm';

type Link = { url: string; message: string; email: string; contact: string | null; push: boolean };

/**
 * Um pedido de nova palavra-passe (R44): gerar o link de uso único e enviá-lo à pessoa (copiar a mensagem, WhatsApp,
 * email ou notificação). O link só aparece aqui, uma vez; gerar outro invalida o anterior. Área interna, só PT-PT.
 */
export function AdminPasswordRequest({ id, open }: { id: string; open: boolean }) {
  const [link, setLink] = useState<Link | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [ask, askSheet] = useAdminConfirm();

  const generate = () =>
    start(async () => {
      const r = await createManualResetLink(id);
      if (!r.ok) return setMsg(r.error);
      setLink(r);
      setMsg(null);
    });

  if (!link) {
    return (
      <div className="mg-form__row">
        <Button loading={pending} onClick={generate}>
          {open ? 'Gerar link' : 'Gerar novo link'}
        </Button>
        {open && (
          <Button
            variant="ghost"
            onClick={() =>
              start(async () => {
                if (!(await ask({ title: 'Ignorar este pedido?', text: 'A pessoa não recebe nada.', action: 'Ignorar', danger: true }))) return;
                const r = await dismissManualReset(id);
                if (!r.ok) setMsg(r.error);
              })
            }
          >
            Ignorar
          </Button>
        )}
        {msg && <p className="mg-admin__note">{msg}</p>}
        {askSheet}
      </div>
    );
  }

  const phone = link.contact?.replace(/[^\d]/g, '') ?? '';
  const wa = `https://wa.me/${phone.length >= 8 ? phone : ''}?text=${encodeURIComponent(link.message)}`;
  const mail = `mailto:${link.email}?subject=${encodeURIComponent('FitnessClub')}&body=${encodeURIComponent(link.message)}`;
  return (
    <div className="mg-admin-form">
      <p className="mg-admin__note">Link de uso único, válido 24 h. Só aparece agora: envia-o já.</p>
      <textarea className="mg-input" readOnly rows={4} value={link.message} onFocus={(e) => e.currentTarget.select()} />
      <div className="mg-form__row">
        <Button
          onClick={async () => {
            await navigator.clipboard.writeText(link.message).catch(() => undefined);
            setMsg('Mensagem copiada.');
          }}
        >
          Copiar mensagem
        </Button>
        <a className="mg-btn mg-btn--subtle" href={wa} target="_blank" rel="noreferrer">
          WhatsApp
        </a>
        <a className="mg-btn mg-btn--subtle" href={mail}>
          Email
        </a>
        {link.push && (
          <Button
            variant="subtle"
            loading={pending}
            onClick={() =>
              start(async () => {
                const r = await pushManualResetLink(id, link.url);
                setMsg(r.ok ? `Notificação enviada a ${r.sent} dispositivo(s).` : r.error);
              })
            }
          >
            Enviar por notificação
          </Button>
        )}
      </div>
      {msg && <p className="mg-admin__note">{msg}</p>}
    </div>
  );
}
