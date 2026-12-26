'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { CalendarCheck, ChevronRight } from 'lucide-react';
import { askNextWeekDaysAll } from '@/actions/coach';

/** R57 — «Pedir os dias da semana» em linha no Hoje do coach: pergunta a todos os alunos ativos os dias da próxima semana (como o antigo botão). */
export function AskWeekDaysRow({ sub }: { sub: string }) {
  const t = useTranslations('coach.weekPlan');
  const te = useTranslations();
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="mg-coach-today__row"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await askNextWeekDaysAll();
          setMsg(res.ok ? t('askedAll', { n: res.data.asked }) : te(res.error));
          router.refresh();
        })
      }
    >
      <span className="mg-coach-today__icon" aria-hidden="true">
        <CalendarCheck size={20} />
      </span>
      <span className="mg-todo__body">
        <span className="mg-todo__title">{t('askAllRow')}</span>
        <span className="mg-todo__sub" role={msg ? 'status' : undefined}>
          {msg ?? sub}
        </span>
      </span>
      <ChevronRight size={20} className="mg-coach-today__chevron" aria-hidden="true" />
    </button>
  );
}
