'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createCoachForm } from '@/actions/coach-forms';
import { Button } from '@/components/ui/Button';

/** «Novo a partir do modelo base» e «Novo em branco» (abre o editor do formulário criado). */
export function CoachFormsNew() {
  const t = useTranslations('coach.forms');
  const te = useTranslations();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const create = (mode: 'base' | 'blank') =>
    start(async () => {
      const res = await createCoachForm(mode);
      if (!res.ok) return setError(te(res.error));
      router.push(`/coach/forms/${res.data.id}`);
    });
  return (
    <div className="mg-form-builder__actions">
      <Button className="mg-btn--body" loading={pending} onClick={() => create('base')}>
        {t('newBase')}
      </Button>
      <Button variant="subtle" disabled={pending} onClick={() => create('blank')}>
        {t('newBlank')}
      </Button>
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
