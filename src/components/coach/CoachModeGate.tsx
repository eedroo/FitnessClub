'use client';

import { resetNavStack } from '@/lib/go-back';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { setCoachMode } from '@/actions/coach';
import { Button } from '@/components/ui/Button';
import Link from '@/components/ui/Link';
import { MODE_TRANSITION_MS, MODE_TRANSITION_REDUCED_MS, ModeTransition } from './ModeTransition';

/** R57 — Página do coach aberta no modo pessoal: trocar para o modo coach e ficar na mesma página, ou voltar. */
export function CoachModeGate() {
  const t = useTranslations('coach.modeGate');
  const te = useTranslations();
  const router = useRouter();
  const [going, setGoing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="mg-body-shell__main mg-coach-gate">
      <section className="mg-coach-gate__card" aria-labelledby="coach-gate-title">
        <h1 id="coach-gate-title" className="mg-coach-gate__title">
          {t('title')}
        </h1>
        <p className="mg-coach-gate__text">{t('text')}</p>
        <Button
          variant="primary"
          block
          loading={pending}
          onClick={() => {
            setError(null);
            setGoing(true);
            const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            start(async () => {
              const [res] = await Promise.all([setCoachMode(true), new Promise((r) => setTimeout(r, reduced ? MODE_TRANSITION_REDUCED_MS : MODE_TRANSITION_MS))]);
              if (!res.ok) {
                setGoing(false);
                return setError(te(res.error));
              }
              resetNavStack(window.location.pathname);
              router.refresh();
            });
          }}
        >
          {t('switch')}
        </Button>
        <Link href="/" className="mg-btn mg-btn--subtle mg-btn--block">
          {t('back')}
        </Link>
        {error && (
          <p className="mg-form__status mg-form__status--error" role="alert">
            {error}
          </p>
        )}
      </section>
      {going && <ModeTransition mode="coach" />}
    </div>
  );
}
