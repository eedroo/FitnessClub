'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { completeTodayTour, completeTour } from '@/actions/fitness';
import { Spotlight } from './Spotlight';

/** Passos do tour: o que acender (`data-tour`) e o texto (`tour.steps.<key>`). Sem alvo: cartão ao centro. */
const ALL_STEPS: { key: string; target: string | null }[] = [
  { key: 'hello', target: null },
  { key: 'today', target: 'nav:/' },
  { key: 'workouts', target: 'nav:/programs' },
  { key: 'ai', target: 'new-program' },
  { key: 'feed', target: 'nav:/feed' },
  { key: 'sessions', target: 'nav:/sessions' },
  { key: 'me', target: 'nav:/corpo' },
  { key: 'settings', target: 'settings' },
];

/**
 * Guia do Hoje (1.2, R43), para quem já tinha conta: a frase do treino, o cartão, a semana, a recuperação, o treino
 * guiado e onde ficaram os programas. Os passos cujo alvo não está no ecrã (depende da situação do dia) saem.
 */
const TODAY_STEPS: { key: string; target: string | null }[] = [
  { key: 'hello', target: null },
  { key: 'title', target: 'today-title' },
  { key: 'hero', target: 'today-hero' },
  { key: 'metrics', target: 'today-metrics' },
  { key: 'week', target: 'today-week' },
  { key: 'recovery', target: 'today-recovery' },
  { key: 'guided', target: null },
  { key: 'programs', target: 'nav:/programs' },
];

/** O pop-up «cara nova» avisa quando fecha, para o guia do Hoje abrir logo a seguir. */
export const NEW_LOOK_CLOSED = 'mg:new-look-closed';
let newLookClosed = false;

/** Chamado pelo pop-up «cara nova» ao fechar (mesmo noutra página: o guia abre quando chegar ao Hoje). */
export function markNewLookClosed() {
  newLookClosed = true;
  window.dispatchEvent(new Event(NEW_LOOK_CLOSED));
}

/**
 * Tour de boas-vindas do app, uma vez por conta (no Hoje, depois das boas-vindas): acende cada separador e o
 * programa feito pela IA, com uma explicação curta. "Saltar" ou o fim marcam-no como visto.
 */
export function AppTour({ ai = true, kind = 'welcome', afterNewLook = false }: { ai?: boolean; kind?: 'welcome' | 'today'; afterNewLook?: boolean }) {
  const today = kind === 'today';
  // Sem IA de utilizador (interruptor «ai» em Escondida), o passo da IA sai do tour.
  const [todaySteps, setTodaySteps] = useState(TODAY_STEPS);
  const STEPS = today ? todaySteps : ai ? ALL_STEPS : ALL_STEPS.filter((s) => s.key !== 'ai');
  const t = useTranslations('tour');
  const stepsNs = today ? 'todaySteps' : 'steps';
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (pathname !== '/') return;
    const start = () => {
      if (today) setTodaySteps(TODAY_STEPS.filter((s) => !s.target || document.querySelector(`[data-tour="${s.target}"]`)));
      setOpen(true);
    };
    // Com o pop-up «cara nova» aberto, espera que ele feche.
    if (!afterNewLook || newLookClosed) return start();
    window.addEventListener(NEW_LOOK_CLOSED, start, { once: true });
    return () => window.removeEventListener(NEW_LOOK_CLOSED, start);
  }, [pathname, today, afterNewLook]);

  const finish = () => {
    setOpen(false);
    void (today ? completeTodayTour() : completeTour()).catch(() => undefined);
  };

  if (!open) return null;
  return (
    <Spotlight
      steps={STEPS.map((s) => ({ ...s, title: t(`${stepsNs}.${s.key}.title`), text: t(`${stepsNs}.${s.key}.text`), highlight: s.key === 'ai' }))}
      doneLabel={t(today ? 'todayDone' : 'done')}
      onFinish={finish}
    />
  );
}
