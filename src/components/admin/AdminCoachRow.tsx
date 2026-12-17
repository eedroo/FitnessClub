'use client';

import { useState, useTransition } from 'react';
import { addCoachByEmail, reviewCoach, setCoachBeta, setCoachPaid, setCoachPro, setCoachSeats } from '@/actions/admin';
import { Button } from '@/components/ui/Button';

export interface AdminCoach {
  userId: string;
  name: string;
  email: string;
  country: string | null;
  bio: string | null;
  status: 'PENDING' | 'VERIFIED' | 'REJECTED';
  rejectReason: string | null;
  seats: number;
  beta: boolean;
  paid: boolean;
  pro: boolean;
  students: number;
  documentUrl: string | null; // link assinado que expira
  documentName: string | null;
  submittedAt: string | null;
}

const STATUS = { PENDING: 'Pendente', VERIFIED: 'Verificado', REJECTED: 'Recusado' } as const;

/** Um coach na fila: ver o documento, aprovar/recusar com motivo, vagas e beta. Área interna, PT-PT. */
export function AdminCoachRow({ coach }: { coach: AdminCoach }) {
  const [reason, setReason] = useState('');
  const [seats, setSeats] = useState(String(coach.seats));
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      const r = await fn();
      setMsg(r.ok ? 'Guardado.' : (r.error ?? 'Erro.'));
    });
  return (
    <li className="mg-admin-form">
      <strong>
        {coach.name} · {STATUS[coach.status]}
        {coach.beta ? ' · beta' : ''}
        {coach.paid ? ' · pago' : ''}
        {coach.pro ? ' · avançado' : ''}
      </strong>
      <span className="mg-admin__note">
        {coach.email} · {coach.country ?? 'sem país'} · {coach.students}/{coach.seats} alunos{coach.paid ? '' : ' (grátis: 1 aluno até ser pago)'}
        {coach.submittedAt ? ` · enviado ${coach.submittedAt}` : ''}
      </span>
      {coach.bio && <span className="mg-admin__note">{coach.bio}</span>}
      {coach.rejectReason && <span className="mg-admin__note">Motivo da recusa: {coach.rejectReason}</span>}
      {coach.documentUrl ? (
        <a className="mg-btn mg-btn--ghost" href={coach.documentUrl} target="_blank" rel="noreferrer">
          Ver documento{coach.documentName ? ` (${coach.documentName})` : ''}
        </a>
      ) : (
        <span className="mg-admin__note">Sem documento.</span>
      )}
      <div className="mg-admin-form__actions">
        <Button disabled={pending || coach.status === 'VERIFIED'} onClick={() => run(() => reviewCoach(coach.userId, 'VERIFIED', null))}>
          Aprovar
        </Button>
        <Button variant="danger" disabled={pending || !reason.trim()} onClick={() => run(() => reviewCoach(coach.userId, 'REJECTED', reason))}>
          Recusar
        </Button>
      </div>
      <label className="mg-admin-form__field">
        Motivo da recusa (vai no aviso)
        <input value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
      </label>
      <div className="mg-admin-form__actions">
        <label className="mg-admin-form__field">
          Vagas
          <input type="number" min={0} max={500} inputMode="numeric" value={seats} onChange={(e) => setSeats(e.target.value)} />
        </label>
        <Button variant="ghost" disabled={pending} onClick={() => run(() => setCoachSeats(coach.userId, Number(seats)))}>
          Guardar vagas
        </Button>
        <Button variant="subtle" disabled={pending} onClick={() => run(() => setCoachBeta(coach.userId, !coach.beta))}>
          {coach.beta ? 'Tirar do beta' : 'Marcar beta'}
        </Button>
        <Button variant="subtle" disabled={pending} onClick={() => run(() => setCoachPaid(coach.userId, !coach.paid))}>
          {coach.paid ? 'Tirar plano pago' : 'Marcar plano pago'}
        </Button>
        <Button variant="subtle" disabled={pending} onClick={() => run(() => setCoachPro(coach.userId, !coach.pro))}>
          {coach.pro ? 'Tirar plano avançado' : 'Marcar plano avançado (IA nos comentários)'}
        </Button>
      </div>
      {msg && (
        <span className="mg-admin-form__status" role="status">
          {msg}
        </span>
      )}
    </li>
  );
}

/** Acrescentar um coach (beta) pelo email da conta — por exemplo, tu próprio. */
export function AdminCoachAdd() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="mg-admin-form">
      <label className="mg-admin-form__field">
        Email da conta
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <div className="mg-admin-form__actions">
        <Button
          disabled={pending || !email}
          onClick={() =>
            start(async () => {
              const r = await addCoachByEmail(email);
              setMsg(r.ok ? 'Coach beta acrescentado (pendente). Aprova em baixo.' : r.error);
            })
          }
        >
          Acrescentar coach beta
        </Button>
      </div>
      {msg && (
        <span className="mg-admin-form__status" role="status">
          {msg}
        </span>
      )}
    </div>
  );
}
