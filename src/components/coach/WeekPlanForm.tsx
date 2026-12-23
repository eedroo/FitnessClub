'use client';

import { useState, useTransition } from 'react';
import { goBack } from '@/lib/go-back';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { answerWeekPlan } from '@/actions/coach';
import { Button } from '@/components/ui/Button';

/**
 * Formulário do fecho semanal (aluno): «que dias vais treinar na semana de …?». Começa com os dias habituais; a
 * resposta vale só para essa semana e avisa o coach.
 */
export function WeekPlanForm({
  planId,
  initial,
  coachName,
  weekLabel,
  minDay = 0,
  thisWeek = false,
}: {
  planId: string;
  initial: number[];
  coachName: string;
  weekLabel: string;
  /** R34: na semana em curso, os dias antes deste (0 = domingo) já passaram e não se escolhem. */
  minDay?: number;
  thisWeek?: boolean;
}) {
  const t = useTranslations('coach.weekPlan');
  const td = useTranslations('fitness.profile.days');
  const te = useTranslations();
  const router = useRouter();
  const [days, setDays] = useState<number[]>(initial);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const toggle = (d: number) => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort((a, b) => a - b)));
  const send = () =>
    start(async () => {
      const res = await answerWeekPlan(planId, days.filter((d) => d >= minDay), note);
      if (!res.ok) return setError(te(res.error));
      setError(null);
      goBack(router);
    });
  return (
    <section className="mg-body-card mg-week-plan" aria-labelledby="week-plan-title">
      <h2 id="week-plan-title" className="mg-week-plan__title">
        {thisWeek ? t('questionNow', { week: weekLabel }) : t('question', { week: weekLabel })}
      </h2>
      <p className="mg-coach-hint">{t('questionHint', { name: coachName })}</p>
      <div className="mg-profile-step__days" role="group" aria-label={t('daysLabel')}>
        {[0, 1, 2, 3, 4, 5, 6].map((d) => (
          <button
            key={d}
            type="button"
            role="checkbox"
            aria-checked={days.includes(d)}
            disabled={d < minDay}
            aria-label={td(`long.${d}`)}
            className={days.includes(d) ? 'mg-profile-step__day mg-profile-step__day--on' : 'mg-profile-step__day'}
            onClick={() => toggle(d)}
          >
            {td(`short.${d}`)}
          </button>
        ))}
      </div>
      <p className="mg-coach-hint">{days.length ? t('count', { n: days.length }) : t('none')}</p>
      <textarea className="mg-input mg-notes__input" rows={2} maxLength={300} value={note} placeholder={t('notePlaceholder')} onChange={(e) => setNote(e.target.value)} aria-label={t('noteLabel')} />
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
      <Button className="mg-btn--body" loading={pending} onClick={send}>
        {t('send')}
      </Button>
    </section>
  );
}
