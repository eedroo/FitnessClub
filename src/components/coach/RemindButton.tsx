'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { remindStudent } from '@/actions/coach';
import { Button } from '@/components/ui/Button';

/** «Lembrar de treinar» (1 por aluno por dia, só se ainda não treinou). */
export function RemindButton({ studentId, state }: { studentId: string; state: 'ready' | 'sent' | 'trained' | 'muted' }) {
  const t = useTranslations('coach.remind');
  const te = useTranslations();
  const [current, setCurrent] = useState(state);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (current !== 'ready') return <span className="mg-coach-hint">{t(`state.${current}`)}</span>;
  return (
    <span className="mg-coach-remind">
      <Button
        variant="subtle"
        loading={pending}
        onClick={() =>
          start(async () => {
            const res = await remindStudent(studentId);
            if (res.ok) return setCurrent('sent');
            setError(te(res.error));
          })
        }
      >
        {t('button')}
      </Button>
      {error && (
        <span className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
