'use client';

import { useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Check, Minus, Plus } from 'lucide-react';
import type { ExerciseMeasure } from '@/lib/fitness/types';
import { SET_LIMITS } from '@/lib/fitness/session';
import type { TimeUnit } from '@/lib/fitness/duration';
import { Button } from '@/components/ui/Button';
import { fromForm, toForm, useKg, useLoc, type SetValues } from './SetRow';

type Form = { reps: string; kg: string; sec: string };
const num = (v: string) => {
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

/** Uma linha grande: − valor + (botões de 56 px; tocar no número abre o teclado numérico). */
function BigStepper({ label, unit, value, step, max, decimal, big, onChange }: { label: string; unit: string; value: string; step: number; max: number; decimal: boolean; big?: boolean; onChange: (v: string) => void }) {
  const t = useTranslations('fitness.session');
  // Separador decimal do locale (vírgula em português, ponto em inglês).
  const sep = (1.5).toLocaleString(useLoc()).charAt(1);
  const fmt = (n: number) => {
    const r = Math.round(Math.min(max, Math.max(0, n)) * 1000) / 1000;
    return decimal ? String(r).replace('.', sep) : String(Math.round(r));
  };
  return (
    <div className={`mg-guided-set__row${big ? ' mg-guided-set__row--big' : ''}`}>
      <button type="button" className="mg-guided-set__btn" aria-label={t('minus', { label, step })} onClick={() => onChange(fmt(num(value) - step))}>
        <Minus size={24} strokeWidth={2} aria-hidden="true" />
      </button>
      <label className="mg-guided-set__field">
        <input
          className="mg-guided-set__value mg-num"
          inputMode={decimal ? 'decimal' : 'numeric'}
          placeholder="0"
          aria-label={label}
          value={value}
          // Largura do próprio número, para a unidade ficar logo ao lado (ajuste pontual desta instância).
          style={{ width: `${Math.max(1, value.length) + 0.4}ch` }}
          onFocus={(e) => e.target.select()}
          onChange={(e) => onChange(e.target.value.replace(decimal ? /[^\d.,]/g : /[^\d]/g, '').slice(0, 6))}
        />
        <span className="mg-guided-set__unit" aria-hidden="true">
          {unit}
        </span>
      </label>
      <button type="button" className="mg-guided-set__btn" aria-label={t('plus', { label, step })} onClick={() => onChange(fmt(num(value) + step))}>
        <Plus size={24} strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * A série em curso, já preenchida: carga (no passo do equipamento) e reps; exercícios por tempo, o tempo; peso do corpo,
 * só reps. «Guardar série» não espera pela rede (vai para a fila).
 */
export function GuidedSet({ measure, unit, prefill, stepGrams, onSave, blocks }: { measure: ExerciseMeasure; unit: TimeUnit; prefill: SetValues; stepGrams: number; onSave: (v: SetValues) => string | null; /** Os blocos das séries, entre os valores e «Guardar série». */ blocks?: ReactNode }) {
  const t = useTranslations('fitness.guided');
  const ts = useTranslations('fitness.session');
  const kg = useKg();
  const loc = useLoc();
  const key = JSON.stringify(prefill);
  const [state, setState] = useState(() => ({ key, form: toForm(prefill, kg, unit, loc) }));
  const [error, setError] = useState<string | null>(null);
  // Depois de cada série o pré-preenchimento muda: recomeça.
  const form = state.key === key ? state.form : toForm(prefill, kg, unit, loc);
  const set = (f: Partial<Form>) => setState({ key, form: { ...form, ...f } });
  return (
    <div className="mg-guided-set">
      <div className="mg-guided-set__values">
        {measure === 'DURATION' ? (
          <BigStepper big label={unit === 'min' ? ts('minutes') : ts('seconds')} unit={unit === 'min' ? t('minutes') : t('seconds')} value={form.sec} step={unit === 'min' ? 1 : 5} max={unit === 'min' ? SET_LIMITS.durationMaxSec / 60 : SET_LIMITS.durationMaxSec} decimal={unit === 'min'} onChange={(sec) => set({ sec })} />
        ) : (
          <>
            {measure === 'REPS_WEIGHT' && (
              <BigStepper big label={ts('kg')} unit={t('kg')} value={form.kg} step={stepGrams / 1000} max={SET_LIMITS.weightMaxGrams / 1000} decimal onChange={(v) => set({ kg: v })} />
            )}
            <BigStepper big={measure === 'REPS'} label={ts('reps')} unit={t('reps')} value={form.reps} step={1} max={SET_LIMITS.repsMax} decimal={false} onChange={(reps) => set({ reps })} />
          </>
        )}
      </div>
      {blocks}
      {error && (
        <p className="mg-set-input__error" role="alert">
          {error}
        </p>
      )}
      {/* A barra (fundo da página com esbatido) fica presa em baixo: o que desliza por baixo some, não fica cortado. */}
      <div className="mg-guided-set__save-bar">
        <Button
          block
          className="mg-guided-set__save"
          onClick={() => {
            const v = fromForm(measure, form, unit);
            setError(v ? onSave(v) : ts('invalid'));
          }}
        >
          <Check size={20} strokeWidth={2.25} aria-hidden="true" /> {t('save')}
        </Button>
      </div>
    </div>
  );
}
