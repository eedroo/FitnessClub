'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { completeTodayTour, completeTour } from '@/actions/fitness';
import { Button } from '@/components/ui/Button';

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

const PAD = 6;

type Box = { top: number; left: number; width: number; height: number };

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
  const [step, setStep] = useState(0);
  const [open, setOpen] = useState(false);
  const [box, setBox] = useState<Box | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const cur = STEPS[step]!;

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

  const measure = useCallback(() => {
    if (!cur.target) return setBox(null);
    const el = document.querySelector<HTMLElement>(`[data-tour="${cur.target}"]`);
    if (!el) return setBox(null);
    const r = el.getBoundingClientRect();
    setBox({ top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 });
  }, [cur.target]);

  useLayoutEffect(() => {
    if (!open) return;
    const el = cur.target ? document.querySelector<HTMLElement>(`[data-tour="${cur.target}"]`) : null;
    el?.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
    measure();
    card.current?.focus();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, cur.target, measure]);

  const finish = () => {
    setOpen(false);
    void (today ? completeTodayTour() : completeTour()).catch(() => undefined);
  };

  if (!open) return null;
  const last = step === STEPS.length - 1;
  // Cartão por cima do alvo quando ele está na metade de baixo do ecrã (a barra de separadores), senão por baixo.
  const below = box ? box.top + box.height / 2 < window.innerHeight / 2 : false;
  const cardPos = !box
    ? undefined
    : below
      ? { top: box.top + box.height + 12 }
      : { bottom: window.innerHeight - box.top + 12 };

  return (
    <div className="mg-tour" role="dialog" aria-modal="true" aria-labelledby="tour-title" onKeyDown={(e) => e.key === 'Escape' && finish()}>
      {box ? (
        <span className="mg-tour__spot" style={{ top: box.top, left: box.left, width: box.width, height: box.height }} aria-hidden="true" />
      ) : (
        <span className="mg-tour__scrim" aria-hidden="true" />
      )}
      <div ref={card} tabIndex={-1} className={`mg-tour__card${box ? '' : ' mg-tour__card--center'}${cur.key === 'ai' ? ' mg-tour__card--ai' : ''}`} style={cardPos}>
        <p className="mg-tour__count">{t('count', { n: step + 1, total: STEPS.length })}</p>
        <h2 id="tour-title" className="mg-tour__title">
          {t(`${stepsNs}.${cur.key}.title`)}
        </h2>
        <p className="mg-tour__text">{t(`${stepsNs}.${cur.key}.text`)}</p>
        <div className="mg-tour__actions">
          {!last && (
            <Button variant="ghost" onClick={finish}>
              {t('skip')}
            </Button>
          )}
          {step > 0 && (
            <Button variant="subtle" onClick={() => setStep(step - 1)}>
              {t('back')}
            </Button>
          )}
          <Button className="mg-btn--body" onClick={() => (last ? finish() : setStep(step + 1))}>
            {last ? t(today ? 'todayDone' : 'done') : t('next')}
          </Button>
        </div>
      </div>
    </div>
  );
}
