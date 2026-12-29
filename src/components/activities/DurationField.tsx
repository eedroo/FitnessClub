'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Minus, Plus } from 'lucide-react';
import { formatDurationShort } from '@/lib/activities/format';

const MAX = 24 * 60;
const PRESETS = [30, 45, 60, 90];

/**
 * R78 — Duração: o valor em grande, menos e mais 5 minutos e quatro durações comuns. Tocar no valor deixa escrever
 * horas e minutos certos. De 1 minuto a 24 horas.
 */
export function DurationField({ value, onChange }: { value: number; onChange: (min: number) => void }) {
  const t = useTranslations('activities');
  const [editing, setEditing] = useState(false);
  const set = (n: number) => onChange(Math.max(1, Math.min(MAX, Math.round(n))));
  const h = Math.floor(value / 60);
  const m = value % 60;
  return (
    <section className="mg-activity-card mg-duration" aria-labelledby="mg-duration-title">
      <h2 id="mg-duration-title" className="mg-activity-card__title">
        {t('duration')}
      </h2>
      <div className="mg-duration__main">
        <button type="button" className="mg-duration__step" aria-label={t('durationMinus')} disabled={value <= 1} onClick={() => set(value - 5 < 1 ? 1 : value - 5)}>
          <Minus size={20} aria-hidden="true" />
        </button>
        {editing ? (
          <div className="mg-duration__edit" role="group" aria-label={t('durationEdit')}>
            <label className="mg-duration__edit-field">
              <input
                className="mg-input"
                type="number"
                inputMode="numeric"
                min={0}
                max={24}
                value={h}
                autoFocus
                onChange={(e) => set(Math.max(0, Math.min(24, Number(e.target.value) || 0)) * 60 + (Number(e.target.value) >= 24 ? 0 : m))}
              />
              <span>{t('hoursShort')}</span>
            </label>
            <label className="mg-duration__edit-field">
              <input className="mg-input" type="number" inputMode="numeric" min={0} max={59} value={m} onChange={(e) => set(h * 60 + Math.max(0, Math.min(59, Number(e.target.value) || 0)))} />
              <span>{t('minutesShort')}</span>
            </label>
            <button type="button" className="mg-duration__done" onClick={() => setEditing(false)}>
              {t('durationDone')}
            </button>
          </div>
        ) : (
          <button type="button" className="mg-duration__value" aria-label={`${t('durationEdit')}: ${formatDurationShort(value, t)}`} onClick={() => setEditing(true)}>
            {h ? (
              <>
                {h}
                <small> h </small>
                {m ? String(m).padStart(2, '0') : null}
                {m ? <small> min</small> : null}
              </>
            ) : (
              <>
                {m}
                <small> min</small>
              </>
            )}
          </button>
        )}
        <button type="button" className="mg-duration__step" aria-label={t('durationPlus')} disabled={value >= MAX} onClick={() => set(value + 5)}>
          <Plus size={20} aria-hidden="true" />
        </button>
      </div>
      <div className="mg-duration__presets" role="group" aria-label={t('durationCommon')}>
        {PRESETS.map((n) => (
          <button key={n} type="button" className={value === n ? 'mg-duration__preset mg-duration__preset--on' : 'mg-duration__preset'} aria-pressed={value === n} onClick={() => set(n)}>
            {formatDurationShort(n, t)}
          </button>
        ))}
      </div>
    </section>
  );
}
