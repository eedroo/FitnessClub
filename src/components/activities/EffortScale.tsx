'use client';

import { useRef, type KeyboardEvent } from 'react';
import { useTranslations } from 'next-intl';
import { effortBand } from '@/lib/activities/types';

/**
 * R78 — Esforço: dez marcas de 1 a 10 com a faixa escrita. Começa por indicar; tocar na marca escolhida tira-a.
 * Rádios com as setas (teclado) e o nome de cada marca para leitores de ecrã.
 */
export function EffortScale({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  const t = useTranslations('activities');
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const label = (n: number) => `${n}, ${t(`effortBands.${effortBand(n)}`).toLowerCase()}`;
  const move = (e: KeyboardEvent, n: number) => {
    const next = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? Math.min(10, n + 1) : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? Math.max(1, n - 1) : null;
    if (next == null) return;
    e.preventDefault();
    onChange(next);
    refs.current[next - 1]?.focus();
  };
  const focusable = value ?? 1;
  return (
    <section className="mg-activity-card mg-effort" aria-labelledby="mg-effort-title">
      <div className="mg-effort__head">
        <h2 id="mg-effort-title" className="mg-activity-card__title">
          {t('effort')}
        </h2>
        <span className="mg-effort__value" aria-live="polite">
          {value ? label(value) : t('effortNone')}
        </span>
      </div>
      <div className="mg-effort__marks" role="radiogroup" aria-labelledby="mg-effort-title">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            ref={(el) => {
              refs.current[n - 1] = el;
            }}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${label(n)}${value === n ? `. ${t('effortClear')}` : ''}`}
            tabIndex={n === focusable ? 0 : -1}
            className={`mg-effort__mark${value != null && n <= value ? ' mg-effort__mark--on' : ''}`}
            onClick={() => onChange(value === n ? null : n)}
            onKeyDown={(e) => move(e, n)}
          >
            <span aria-hidden="true" />
          </button>
        ))}
      </div>
      <div className="mg-effort__ends" aria-hidden="true">
        <span>{t('effortBands.easy')}</span>
        <span>{t('effortBands.allOut')}</span>
      </div>
    </section>
  );
}
