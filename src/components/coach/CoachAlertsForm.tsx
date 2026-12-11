'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { saveCoachAlerts } from '@/actions/coach';
import { Button } from '@/components/ui/Button';
import { TextInput } from '@/components/ui/TextInput';

/** Alertas configuráveis: dias sem treinar e queda % nos treinos por semana. */
export function CoachAlertsForm({ initial }: { initial: { alertDays: number; dropPct: number } }) {
  const t = useTranslations('coach.students.alertsForm');
  const te = useTranslations();
  const [days, setDays] = useState(String(initial.alertDays));
  const [drop, setDrop] = useState(String(initial.dropPct));
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const digits = (v: string) => v.replace(/[^\d]/g, '').slice(0, 3);
  return (
    <div className="mg-workout-item-form">
      <label>
        {t('days')}
        <TextInput inputMode="numeric" value={days} onChange={(e) => setDays(digits(e.target.value))} />
      </label>
      <label>
        {t('drop')}
        <TextInput inputMode="numeric" value={drop} onChange={(e) => setDrop(digits(e.target.value))} />
      </label>
      <div className="mg-workout-item-form__note">
        <Button
          variant="ghost"
          loading={pending}
          onClick={() =>
            start(async () => {
              const res = await saveCoachAlerts(Number(days), Number(drop));
              setStatus(res.ok ? { ok: true, text: t('saved') } : { ok: false, text: te(res.error === 'common.errors.generic' ? 'coach.students.alertsForm.invalid' : res.error) });
            })
          }
        >
          {t('save')}
        </Button>
        {status && (
          <p className={status.ok ? 'mg-form__status' : 'mg-form__status mg-form__status--error'} role={status.ok ? 'status' : 'alert'}>
            {status.text}
          </p>
        )}
      </div>
    </div>
  );
}
