'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { markCoachTourSeen } from '@/actions/coach-signup';
import { Spotlight, type SpotlightStep } from '@/components/body/Spotlight';
import { COACH_TOUR_STEPS, coachTourFor, type CoachTour as Screen } from '@/lib/coach/tour';

const WAIT_MS = 6000;

/**
 * Guia do modo coach (R67): ao abrir pela primeira vez cada separador, acende o que lá há. Espera que a página apareça
 * (pode estar ainda no esqueleto) e deixa de fora os passos cujo alvo não está no ecrã.
 */
export function CoachTour({ seen: initial }: { seen: string[] }) {
  const t = useTranslations('tour');
  const pathname = usePathname();
  const [seen, setSeen] = useState(initial);
  const [open, setOpen] = useState<{ screen: Screen; steps: SpotlightStep[] } | null>(null);
  const screen = coachTourFor(pathname, seen);

  useEffect(() => {
    setOpen(null);
    if (!screen) return;
    const steps = COACH_TOUR_STEPS[screen];
    const there = (target: string) => !!document.querySelector(`[data-tour="${target}"]`);
    // O sinal de que a página já apareceu: um alvo dela (a barra de separadores está sempre lá).
    const own = steps.flatMap((s) => (s.target && s.target !== 'nav' ? [s.target] : []));
    const since = Date.now();
    const id = window.setInterval(() => {
      if (!own.some(there)) {
        if (Date.now() - since > WAIT_MS) window.clearInterval(id);
        return;
      }
      window.clearInterval(id);
      setOpen({
        screen,
        steps: steps.filter((s) => !s.target || there(s.target)).map((s) => ({ ...s, title: t(`coach.${screen}.${s.key}.title`), text: t(`coach.${screen}.${s.key}.text`) })),
      });
    }, 150);
    return () => window.clearInterval(id);
  }, [screen, t]);

  if (!open || open.screen !== screen) return null;
  return (
    <Spotlight
      key={open.screen}
      steps={open.steps}
      doneLabel={t(open.screen === 'today' ? 'coachDone' : 'coachGotIt')}
      onFinish={() => {
        setSeen((s) => [...s, open.screen]);
        void markCoachTourSeen(open.screen).catch(() => undefined);
      }}
    />
  );
}
