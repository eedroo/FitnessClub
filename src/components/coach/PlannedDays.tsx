'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { setPlannedDays } from '@/actions/coach';
import { Button } from '@/components/ui/Button';

/** Dias planeados do aluno (definidos pelo coach; por defeito, os da anamnese). */
export function PlannedDays({ studentId, initial }: { studentId: string; initial: number[] }) {
  const t = useTranslations('coach.programs');
  const td = useTranslations('fitness.profile.days');
  const [days, setDays] = useState<number[]>(initial);
  const [saved, setSaved] = useState(true);
  const [pending, start] = useTransition();
  const toggle = (d: number) => {
    setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort((a, b) => a - b)));
    setSaved(false);
  };
  return (
    <div className="mg-coach-days">
      <div className="mg-profile-step__days" role="group" aria-label={t('plannedDays')}>
        {[0, 1, 2, 3, 4, 5, 6].map((d) => (
          <button
            key={d}
            type="button"
            role="checkbox"
            aria-checked={days.includes(d)}
            aria-label={td(`long.${d}`)}
            className={days.includes(d) ? 'mg-profile-step__day mg-profile-step__day--on' : 'mg-profile-step__day'}
            onClick={() => toggle(d)}
          >
            {td(`short.${d}`)}
          </button>
        ))}
      </div>
      <Button
        variant="ghost"
        loading={pending}
        disabled={saved}
        onClick={() =>
          start(async () => {
            const res = await setPlannedDays(studentId, days);
            setSaved(res.ok);
          })
        }
      >
        {saved ? t('daysSaved') : t('saveDays')}
      </Button>
    </div>
  );
}
