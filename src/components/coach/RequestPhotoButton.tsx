'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { requestProgressPhoto } from '@/actions/coach';
import { Button } from '@/components/ui/Button';

/** «Pedir foto de acompanhamento» (ficha › Corpo): o aluno é avisado e o pedido fica à vista até ele enviar. */
export function RequestPhotoButton({ studentId, pending: requested }: { studentId: string; pending: boolean }) {
  const t = useTranslations('coach.photos');
  const te = useTranslations();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="mg-week-ask">
      <Button
        variant="subtle"
        loading={pending}
        onClick={() =>
          start(async () => {
            const res = await requestProgressPhoto(studentId);
            if (!res.ok) return setError(te(res.error));
            setError(null);
            router.refresh();
          })
        }
      >
        {requested ? t('askAgain') : t('ask')}
      </Button>
      {requested && <p className="mg-coach-hint">{t('waiting')}</p>}
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
