'use client';

import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';

export interface SpotlightStep {
  key: string;
  /** O elemento a acender (`data-tour`); `null` = cartão ao centro. */
  target: string | null;
  title: string;
  text: string;
  /** Moldura na cor da IA. */
  highlight?: boolean;
}

const PAD = 6;
type Box = { top: number; left: number; width: number; height: number };

/**
 * Guia por passos por cima da app: escurece tudo menos o alvo e explica-o num cartão, com «Voltar», «Seguinte» e
 * «Saltar» (também com Escape). Usado pelo `AppTour` e pelo `CoachTour`.
 */
export function Spotlight({ steps, doneLabel, onFinish }: { steps: SpotlightStep[]; doneLabel: string; onFinish: () => void }) {
  const t = useTranslations('tour');
  const [step, setStep] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const cur = steps[step]!;

  const measure = useCallback(() => {
    if (!cur.target) return setBox(null);
    const el = document.querySelector<HTMLElement>(`[data-tour="${cur.target}"]`);
    if (!el) return setBox(null);
    const r = el.getBoundingClientRect();
    setBox({ top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 });
  }, [cur.target]);

  useLayoutEffect(() => {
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
  }, [cur.target, measure]);

  const last = step === steps.length - 1;
  // Cartão por cima do alvo quando ele está na metade de baixo do ecrã (a barra de separadores), senão por baixo.
  const below = box ? box.top + box.height / 2 < window.innerHeight / 2 : false;
  const cardPos = !box ? undefined : below ? { top: box.top + box.height + 12 } : { bottom: window.innerHeight - box.top + 12 };

  return (
    <div className="mg-tour" role="dialog" aria-modal="true" aria-labelledby="tour-title" onKeyDown={(e) => e.key === 'Escape' && onFinish()}>
      {box ? (
        <span className="mg-tour__spot" style={{ top: box.top, left: box.left, width: box.width, height: box.height }} aria-hidden="true" />
      ) : (
        <span className="mg-tour__scrim" aria-hidden="true" />
      )}
      <div ref={card} tabIndex={-1} className={`mg-tour__card${box ? '' : ' mg-tour__card--center'}${cur.highlight ? ' mg-tour__card--ai' : ''}`} style={cardPos}>
        <p className="mg-tour__count">{t('count', { n: step + 1, total: steps.length })}</p>
        <h2 id="tour-title" className="mg-tour__title">
          {cur.title}
        </h2>
        <p className="mg-tour__text">{cur.text}</p>
        <div className="mg-tour__actions">
          {!last && (
            <Button variant="ghost" onClick={onFinish}>
              {t('skip')}
            </Button>
          )}
          {step > 0 && (
            <Button variant="subtle" onClick={() => setStep(step - 1)}>
              {t('back')}
            </Button>
          )}
          <Button className="mg-btn--body" onClick={() => (last ? onFinish() : setStep(step + 1))}>
            {last ? doneLabel : t('next')}
          </Button>
        </div>
      </div>
    </div>
  );
}
