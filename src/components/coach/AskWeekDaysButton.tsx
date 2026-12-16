'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { askNextWeekDays, askNextWeekDaysAll } from '@/actions/coach';
import { Button } from '@/components/ui/Button';

/** «Perguntar os dias da próxima semana» a um aluno (`studentId`) ou a todos os alunos ativos. */
export function AskWeekDaysButton({ studentId }: { studentId?: string }) {
  const t = useTranslations('coach.weekPlan');
  const te = useTranslations();
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const ask = () =>
    start(async () => {
      if (studentId) {
        const res = await askNextWeekDays(studentId);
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
      <Button variant="subtle" loading={pending} onClick={ask}>
        {studentId ? t('ask') : t('askAll')}
      </Button>
      {msg && (
        <p className="mg-form__status" role="status">
          {msg}
        </p>
      )}
    </div>
  );
}
