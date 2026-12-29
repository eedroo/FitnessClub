'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { FileText } from 'lucide-react';
import Link from '@/components/ui/Link';
import { reviewCoach } from '@/actions/admin';
import { Button } from '@/components/ui/Button';
import { BottomSheet } from '@/components/ui/BottomSheet';
import type { AdminCoach } from './AdminCoachRow';

/**
 * R83 — Um coach à espera de verificação: quem é, país e há quanto tempo espera, o documento por link privado (que
 * expira), «Recusar» (pede o motivo, que vai no aviso) e «Aprovar». As outras definições ficam na página do coach.
 */
export function AdminCoachReview({ coach, waiting }: { coach: AdminCoach; waiting: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (decision: 'VERIFIED' | 'REJECTED') =>
    start(async () => {
      const r = await reviewCoach(coach.userId, decision, decision === 'REJECTED' ? reason : null);
      if (!r.ok) return setMsg(r.error ?? 'Erro.');
      setOpen(false);
      router.refresh();
    });
  return (
    <article className="mg-admin-review">
      <div className="mg-admin-review__head">
        <span className="mg-set-row__icon" aria-hidden="true">
          <FileText size={18} strokeWidth={1.75} />
        </span>
        <span className="mg-set-row__text">
          <span className="mg-set-row__label">{coach.name}</span>
          <span className="mg-set-row__hint">
            {[coach.country === 'BR' ? 'Brasil' : coach.country === 'PT' ? 'Portugal' : 'Sem país', waiting].join('. ')}
          </span>
        </span>
      </div>
      <p className="mg-admin__note">{coach.email}</p>
      {coach.bio && <p className="mg-admin-review__bio">{coach.bio}</p>}
      {coach.documentUrl ? (
        <a className="mg-btn mg-btn--subtle mg-btn--block" href={coach.documentUrl} target="_blank" rel="noreferrer">
          Ver documento{coach.documentName ? ` (${coach.documentName})` : ''}
        </a>
      ) : (
        <p className="mg-admin__note">Ainda sem documento.</p>
      )}
      <div className="mg-admin-review__actions">
        <Button variant="ghost" disabled={pending} onClick={() => setOpen(true)}>
          Recusar
        </Button>
        <Button loading={pending && !open} onClick={() => run('VERIFIED')}>
          Aprovar
        </Button>
      </div>
      <Link href={`/admin/coaches/${coach.userId}`} className="mg-admin-review__more">
        Vagas, beta e plano
      </Link>
      {msg && !open && (
        <p className="mg-admin-form__status" role="alert">
          {msg}
        </p>
      )}
      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title={`Recusar ${coach.name}?`}
        className="mg-admin-sheet"
        footer={
          <div className="mg-admin-confirm__actions">
            <Button variant="subtle" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button variant="danger" loading={pending} disabled={!reason.trim()} onClick={() => run('REJECTED')}>
              Recusar
            </Button>
          </div>
        }
      >
        <label className="mg-admin-form__field">
          Motivo (vai no aviso à pessoa)
          <textarea className="mg-input" rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
        <p className="mg-admin__note">Recusado não convida alunos; mantém os que já tem. Pode reenviar o documento.</p>
        {msg && (
          <p className="mg-admin-form__status" role="alert">
            {msg}
          </p>
        )}
      </BottomSheet>
    </article>
  );
}
