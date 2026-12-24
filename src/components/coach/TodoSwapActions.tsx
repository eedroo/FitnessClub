'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { decideExerciseSwap } from '@/actions/coach';

/** R56 — Aprovar ou recusar a troca ali mesmo, na página Por tratar (a linha sai depois de decidir). */
export function TodoSwapActions({ requestId }: { requestId: string }) {
  const t = useTranslations('coach.todo');
  const te = useTranslations();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const decide = (approve: boolean) =>
    start(async () => {
      const res = await decideExerciseSwap(requestId, approve);
      if (!res.ok) return setError(te(res.error ?? 'common.errors.generic'));
      router.refresh();
    });
  return (
    <>
      <div className="mg-todo__decide">
        <button type="button" className="mg-todo__chip mg-todo__chip--strong" disabled={pending} aria-busy={pending} onClick={() => decide(true)}>
          {t('approve')}
        </button>
        <button type="button" className="mg-todo__chip" disabled={pending} onClick={() => decide(false)}>
          {t('reject')}
        </button>
      </div>
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
