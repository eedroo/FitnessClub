'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { setStudentGoalRate } from '@/actions/coach';
import { GOAL_RATES, type GoalDirection } from '@/lib/body/weight';
import { formatGramsAsKg } from '@/lib/weight';
import { isAppLocale, intlLocale } from '@/i18n/locales';

/**
 * Ficha › Corpo: a meta de peso do aluno (direcção e alvo são dele) e o ritmo semanal, que é o coach que define.
 * Enquanto não houver ritmo, o cartão fica em destaque («Por definir»).
 */
export function CoachGoalRate({ studentId, direction, rate, target }: { studentId: string; direction: GoalDirection; rate: number | null; target: string | null }) {
  const t = useTranslations('coach.goalRate');
  const tb = useTranslations('body.goal');
  const tg = useTranslations('coach.anamnesis.body.goals');
  const te = useTranslations();
  const raw = useLocale();
  const loc = intlLocale(isAppLocale(raw) ? raw : 'pt-PT');
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const sign = direction === 'GAIN' ? '+' : '−';
  const missing = direction !== 'MAINTAIN' && rate == null;

  const pick = (r: number) =>
    start(async () => {
      const res = await setStudentGoalRate(studentId, r);
      if (!res.ok) return setError(te(res.error));
      setError(null);
      router.refresh();
    });

  return (
    <section className={missing ? 'mg-coach-goal-rate mg-coach-goal-rate--missing' : 'mg-coach-goal-rate'}>
      <p className="mg-coach-goal-rate__line">
        <strong>{tg(`${direction}.name`)}</strong>
        {target && <span>{t('target', { kg: target })}</span>}
      </p>
      {direction === 'MAINTAIN' ? (
        <p className="mg-coach-hint">{t('maintain')}</p>
      ) : (
        <>
          <p className="mg-coach-hint">{missing ? t('missing') : t('hint')}</p>
          <div className="mg-goal-sheet__rates" role="radiogroup" aria-label={tb('rate')}>
            {GOAL_RATES[direction].map((r) => (
              <button key={r} type="button" role="radio" aria-checked={rate === r} className="mg-chip-toggle" disabled={pending} onClick={() => pick(r)}>
                {tb('rateOption', { sign, kg: formatGramsAsKg(r, loc) })}
              </button>
            ))}
          </div>
        </>
      )}
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
