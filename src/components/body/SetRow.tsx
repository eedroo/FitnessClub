'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { ExerciseMeasure, SetInput } from '@/lib/fitness/types';
import { SET_LIMITS } from '@/lib/fitness/session';
import { formatDuration, toSeconds, type TimeUnit } from '@/lib/fitness/duration';
import { formatGramsAsKg, parseKgToGrams } from '@/lib/weight';
import { isAppLocale, intlLocale } from '@/i18n/locales';
import { Button } from '@/components/ui/Button';
import { NumberStepper } from './NumberStepper';
import { PrTrophy } from './PrTrophy';
import { SetLine } from './SetLine';

export type SetValues = Omit<SetInput, 'exerciseId'>;

export function useKg() {
  const raw = useLocale();
  const loc = intlLocale(isAppLocale(raw) ? raw : 'pt-PT');
  return (g: number) => formatGramsAsKg(g, loc);
}

export function useLoc() {
  const raw = useLocale();
  return intlLocale(isAppLocale(raw) ? raw : 'pt-PT');
}

/**
 * Campos editáveis (texto) a partir de valores; e o caminho inverso, com validação de formato.
 * O tempo vai no campo `sec` já na unidade do exercício (minutos no cardio); a base guarda sempre segundos.
 */
export function toForm(v: SetValues, kg: (g: number) => string, unit: TimeUnit, loc: string) {
  return { reps: v.reps != null ? String(v.reps) : '', kg: v.weightGrams != null ? kg(v.weightGrams) : '', sec: v.durationSec != null ? formatDuration(v.durationSec, unit, loc) : '' };
}

export function fromForm(measure: ExerciseMeasure, f: { reps: string; kg: string; sec: string }, unit: TimeUnit): SetValues | null {
  const int = (s: string) => (s.trim() === '' ? undefined : Number(s));
  if (measure === 'DURATION') {
    const sec = toSeconds(f.sec, unit);
    return sec != null && Number.isNaN(sec) ? null : { durationSec: sec };
  }
  const reps = int(f.reps);
  if (measure === 'REPS') return { reps };
  try {
    const g = parseKgToGrams(f.kg);
    return { reps, ...(g !== null && { weightGrams: g }) };
  } catch {
    return null;
  }
}

/** Steppers para uma série: reps ±1 e kg ±2,5, ou segundos ±5 (minutos ±1 no cardio). */
function SetFields({ measure, unit, form, setForm }: { measure: ExerciseMeasure; unit: TimeUnit; form: { reps: string; kg: string; sec: string }; setForm: (f: { reps: string; kg: string; sec: string }) => void }) {
  const t = useTranslations('fitness.session');
  if (measure === 'DURATION' && unit === 'min') {
    return <NumberStepper label={t('minutes')} kind="time" value={form.sec} step={1} max={SET_LIMITS.durationMaxSec / 60} decimal onChange={(sec) => setForm({ ...form, sec })} />;
  }
  if (measure === 'DURATION') {
    return <NumberStepper label={t('seconds')} kind="time" value={form.sec} step={5} max={SET_LIMITS.durationMaxSec} onChange={(sec) => setForm({ ...form, sec })} />;
  }
  return (
    <>
      <NumberStepper label={t('reps')} kind="reps" value={form.reps} step={1} max={SET_LIMITS.repsMax} onChange={(reps) => setForm({ ...form, reps })} />
      {measure === 'REPS_WEIGHT' && (
        <NumberStepper label={t('kg')} kind="kg" value={form.kg} step={2.5} max={SET_LIMITS.weightMaxGrams / 1000} decimal onChange={(kg) => setForm({ ...form, kg })} />
      )}
    </>
  );
}

/** Uma série feita: toque para editar ou apagar. */
export function SetRow({
  n,
  measure,
  unit = 'sec',
  values,
  pending,
  prKinds = [],
  fresh = false,
  at = null,
  onSave,
  onDelete,
  initialEditing = false,
  onClose,
}: {
  n: number;
  /** Abre já em edição (bloco da sessão guiada); `onClose` ao guardar, apagar ou cancelar. */
  initialEditing?: boolean;
  onClose?: () => void;
  /** Quando foi feita (ISO), para a hora na linha. */
  at?: string | null;
  measure: ExerciseMeasure;
  /** Minutos no cardio. */
  unit?: TimeUnit;
  values: SetValues;
  pending?: boolean;
  /** recordes desta série (troféu; `fresh` anima quando acabou de ser batido). */
  prKinds?: string[];
  fresh?: boolean;
  onSave: (v: SetValues) => Promise<string | null>;
  onDelete: () => Promise<void>;
}) {
  const t = useTranslations('fitness.session');
  const kg = useKg();
  const loc = useLoc();
  const [editing, setEditingState] = useState(initialEditing);
  const setEditing = (on: boolean) => {
    setEditingState(on);
    if (!on) onClose?.();
  };
  const [form, setForm] = useState(() => toForm(values, kg, unit, loc));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (editing) {
    return (
      <li className="mg-set-edit">
        <SetFields measure={measure} unit={unit} form={form} setForm={setForm} />
        {error && (
          <p className="mg-set-input__error" role="alert">
            {error}
          </p>
        )}
        <Button
          className="mg-btn--body"
          loading={busy}
          onClick={async () => {
            const v = fromForm(measure, form, unit);
            if (!v) return setError(t('invalid'));
            setBusy(true);
            const err = await onSave(v);
            setBusy(false);
            if (err) return setError(err);
            setEditing(false);
          }}
        >
          {t('save')}
        </Button>
        <Button
          variant="danger"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await onDelete();
            setBusy(false);
            onClose?.();
          }}
        >
          {t('deleteSet')}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={() => setEditing(false)}>
          {t('cancel')}
        </Button>
      </li>
    );
  }
  return (
    <li>
      <button
        type="button"
        className={`mg-set-row${pending ? ' mg-set-row--pending' : ''}`}
        disabled={pending}
        aria-label={t('editSet', { n })}
        onClick={() => {
          setForm(toForm(values, kg, unit, loc));
          setError(null);
          setEditing(true);
        }}
      >
        <SetLine
          time={at ? new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null}
          reps={values.durationSec != null ? null : (values.reps ?? null)}
          kg={values.durationSec == null && values.weightGrams != null ? kg(values.weightGrams) : null}
          seconds={values.durationSec ?? null}
          unit={unit}
          end={prKinds.length ? <PrTrophy kinds={prKinds} fresh={fresh} /> : <span aria-hidden="true">{pending ? '…' : '✓'}</span>}
        />
      </button>
    </li>
  );
}

/** Próxima série, pré-preenchida, com "Feita ✓". */
export function SetInputRow({
  measure,
  unit = 'sec',
  prefill,
  onDone,
}: {
  measure: ExerciseMeasure;
  unit?: TimeUnit;
  prefill: SetValues;
  onDone: (v: SetValues) => string | null;
}) {
  const t = useTranslations('fitness.session');
  const kg = useKg();
  const loc = useLoc();
  const key = JSON.stringify(prefill);
  const [state, setState] = useState(() => ({ key, form: toForm(prefill, kg, unit, loc) }));
  const [error, setError] = useState<string | null>(null);
  // O pré-preenchimento muda depois de cada série: recomeça o formulário.
  const form = state.key === key ? state.form : toForm(prefill, kg, unit, loc);
  const setForm = (f: typeof form) => setState({ key, form: f });
  return (
    <div className="mg-set-input">
      <SetFields measure={measure} unit={unit} form={form} setForm={setForm} />
      {error && (
        <p className="mg-set-input__error" role="alert">
          {error}
        </p>
      )}
      <Button
        className="mg-btn--body mg-set-input__done"
        onClick={() => {
          const v = fromForm(measure, form, unit);
          const err = v ? onDone(v) : t('invalid');
          setError(err);
        }}
      >
        {t('done')}
      </Button>
    </div>
  );
}
