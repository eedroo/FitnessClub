'use client';

import { resetNavStack } from '@/lib/go-back';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { setCoachMode } from '@/actions/coach';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { MODE_TRANSITION_MS, MODE_TRANSITION_REDUCED_MS, ModeTransition } from './ModeTransition';

/**
 * Definições: modo pessoal ↔ modo coach. A área do coach só abre no modo coach (R57; no modo pessoal, `CoachModeGate`). Ao mudar, o ecrã da marca (`ModeTransition`) cobre a troca e abre logo a
 * página principal do modo: Hoje (coach) ou Treinos (para mim).
 */
export function CoachModeSwitch({ initial }: { initial: boolean }) {
  const t = useTranslations('coach.mode');
  const te = useTranslations();
  const router = useRouter();
  const [mode, setMode] = useState<'user' | 'coach'>(initial ? 'coach' : 'user');
  const [error, setError] = useState<string | null>(null);
  const [going, setGoing] = useState<'user' | 'coach' | null>(null);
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
          setError(null);
          setGoing(next);
          const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          start(async () => {
            // A animação dura pelo menos o tempo dela, mesmo que a troca seja mais rápida.
            const [res] = await Promise.all([setCoachMode(next === 'coach'), new Promise((r) => setTimeout(r, reduced ? MODE_TRANSITION_REDUCED_MS : MODE_TRANSITION_MS))]);
            if (!res.ok) {
              setGoing(null);
              setMode(next === 'coach' ? 'user' : 'coach');
              return setError(te(res.error));
            }
            resetNavStack();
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
      {going && <ModeTransition mode={going} />}
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
