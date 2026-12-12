'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { setCoachMode } from '@/actions/coach';
import { SegmentedControl } from '@/components/ui/SegmentedControl';

/**
 * Definições: modo pessoal ↔ modo coach. Só muda a interface (a navegação); as mensagens, os avisos e a área do
 * coach continuam acessíveis nos dois modos.
 */
export function CoachModeSwitch({ initial }: { initial: boolean }) {
  const t = useTranslations('coach.mode');
  const te = useTranslations();
  const router = useRouter();
  const [mode, setMode] = useState<'user' | 'coach'>(initial ? 'coach' : 'user');
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  return (
    <div className="mg-coach-mode">
      <SegmentedControl
        name="coach-mode"
        legend={t('legend')}
        value={mode}
        onChange={(v) => {
          const next = v as 'user' | 'coach';
          setMode(next);
          start(async () => {
            const res = await setCoachMode(next === 'coach');
            if (!res.ok) {
              setMode(next === 'coach' ? 'user' : 'coach');
              return setError(te(res.error));
            }
            router.push(next === 'coach' ? '/coach' : '/');
            router.refresh();
          });
        }}
        options={[
          { value: 'user', label: t('user') },
          { value: 'coach', label: t('coach') },
        ]}
      />
      <p className="mg-coach-hint">{t('hint')}</p>
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
