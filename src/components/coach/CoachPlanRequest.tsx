'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { requestCoachPlan } from '@/actions/coach-signup';
import { Button } from '@/components/ui/Button';

/** «Pedir o plano pago» (R67): envia o pedido ao admin e passa a mostrar que foi enviado. */
export function CoachPlanRequest({ requested }: { requested: boolean }) {
  const t = useTranslations('coach.planCard');
  const te = useTranslations();
  const [sent, setSent] = useState(requested);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (sent)
    return (
      <p className="mg-plan-notice__text" role="status">
        {t('sent')}
      </p>
    );
  return (
    <>
      <Button
        loading={pending}
        onClick={() =>
          start(async () => {
            const res = await requestCoachPlan();
            if (!res.ok) return setError(te(res.error));
            setSent(true);
          })
        }
      >
        {t('cta')}
      </Button>
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
