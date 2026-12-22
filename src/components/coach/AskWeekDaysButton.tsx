'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { askNextWeekDays, askNextWeekDaysAll } from '@/actions/coach';
import { Button } from '@/components/ui/Button';

/** «Perguntar os dias da próxima semana» a um aluno (`studentId`) ou a todos os alunos ativos; com `which="current"` (R34), os desta semana. */
export function AskWeekDaysButton({ studentId, which = 'next' }: { studentId?: string; which?: 'next' | 'current' }) {
  const t = useTranslations('coach.weekPlan');
  const te = useTranslations();
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const ask = () =>
    start(async () => {
      if (studentId) {
        const res = await askNextWeekDays(studentId, which);
        if (!res.ok) return setMsg(te(res.error));
        setMsg(t(res.data.status === 'answered' ? 'alreadyAnswered' : 'asked'));
      } else {
        const res = await askNextWeekDaysAll();
        if (!res.ok) return setMsg(te(res.error));
        setMsg(t('askedAll', { n: res.data.asked }));
      }
      router.refresh();
    });
  return (
    <div className="mg-week-ask">
      <Button variant="ghost" loading={pending} onClick={ask}>
        {studentId ? t(which === 'current' ? 'askNow' : 'ask') : t('askAll')}
      </Button>
      {msg && (
        <p className="mg-form__status" role="status">
          {msg}
        </p>
      )}
    </div>
  );
}
