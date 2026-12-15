'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import Link from '@/components/ui/Link';
import { decideExerciseSwap } from '@/actions/coach';
import { Button } from '@/components/ui/Button';

export interface SwapRow {
  id: string;
  from: string;
  to: string;
  reason: string | null;
  workoutId: string;
  workoutName: string;
}

/** Ficha do aluno: pedidos de troca de exercício à espera do coach (aprovar faz a troca; recusar mantém). */
export function CoachSwapRequests({ rows }: { rows: SwapRow[] }) {
  const t = useTranslations('coach.swap');
  const te = useTranslations();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const decide = (id: string, approve: boolean) =>
    start(async () => {
      const res = await decideExerciseSwap(id, approve);
      setMsg(res.ok ? t(approve ? 'approved' : 'rejected') : te(res.error));
      router.refresh();
    });
  return (
    <>
      <ul className="mg-swaps">
        {rows.map((r) => (
          <li key={r.id} className="mg-swaps__item">
            <span className="mg-swaps__change">{t('item', { from: r.from, to: r.to })}</span>
            <Link href={`/workouts/${r.workoutId}`} className="mg-swaps__meta">
              {t('inWorkout', { name: r.workoutName })}
            </Link>
            {r.reason && <span className="mg-swaps__meta">{r.reason}</span>}
            <span className="mg-swaps__actions">
              <Button disabled={pending} onClick={() => decide(r.id, true)}>
                {t('approve')}
              </Button>
              <Button variant="ghost" disabled={pending} onClick={() => decide(r.id, false)}>
                {t('reject')}
              </Button>
            </span>
          </li>
        ))}
      </ul>
      {msg && (
        <p className="mg-form__status" role="status">
          {msg}
        </p>
      )}
    </>
  );
}
