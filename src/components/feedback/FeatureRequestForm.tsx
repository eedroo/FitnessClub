'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { submitFeatureRequest } from '@/actions/feedback';
import { REQUEST_CATEGORIES } from '@/lib/feedback/requests';
import { Button } from '@/components/ui/Button';

/** «Pedir funcionalidade»: texto livre + categoria (treino, coach, comunidade, outro). */
export function FeatureRequestForm({ fromCoach = false, defaultCategory = 'TRAINING' }: { fromCoach?: boolean; defaultCategory?: (typeof REQUEST_CATEGORIES)[number] }) {
  const t = useTranslations('requests');
  const te = useTranslations();
  const [category, setCategory] = useState<string>(defaultCategory);
  const [text, setText] = useState('');
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="mg-feature-request">
      <p className="mg-form__status">{t('hint')}</p>
      <div className="mg-coach-chips" role="radiogroup" aria-label={t('category')}>
        {REQUEST_CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={category === c}
            className={category === c ? 'mg-coach-chips__chip mg-coach-chips__chip--on' : 'mg-coach-chips__chip'}
            onClick={() => setCategory(c)}
          >
            {t(`categories.${c}`)}
          </button>
        ))}
      </div>
      <textarea className="mg-input mg-notes__input" rows={4} maxLength={1000} value={text} placeholder={t('placeholder')} onChange={(e) => setText(e.target.value)} aria-label={t('title')} />
      <Button
        variant="subtle"
        loading={pending}
        disabled={text.trim().length < 10}
        onClick={() =>
          start(async () => {
            const res = await submitFeatureRequest({ category, text, fromCoach });
            if (!res.ok) return setStatus({ ok: false, text: te(res.error) });
            setText('');
            setStatus({ ok: true, text: t('thanks') });
          })
        }
      >
        {t('send')}
      </Button>
      {status && (
        <p className={status.ok ? 'mg-form__status' : 'mg-form__status mg-form__status--error'} role={status.ok ? 'status' : 'alert'}>
          {status.text}
        </p>
      )}
    </div>
  );
}
