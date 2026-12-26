'use client';

import { finishFlow } from '@/lib/go-back';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { findCoachInvite } from '@/actions/coach';
import { Button } from '@/components/ui/Button';
import { TextInput } from '@/components/ui/TextInput';

/** «Tenho um código»: escreve o código do coach e abre o ecrã de consentimento. */
export function CoachCodeForm() {
  const t = useTranslations('coach.join');
  const te = useTranslations();
  const router = useRouter();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="mg-form"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await findCoachInvite(code);
          if (!res.ok) return setError(te(res.error));
          finishFlow(router, `/c/${res.data.token}`);
        });
      }}
    >
      <p className="mg-form__status">{t('text')}</p>
      <label className="mg-activity-form__field">
        {t('label')}
        <TextInput
          value={code}
          maxLength={12}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          placeholder="ABCD2345"
          className="mg-coach-code"
          onChange={(e) => setCode(e.target.value)}
        />
      </label>
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" block loading={pending} disabled={code.trim().length < 8}>
        {t('submit')}
      </Button>
    </form>
  );
}
