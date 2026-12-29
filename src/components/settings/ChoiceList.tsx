'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { Check } from 'lucide-react';
import { saveOptimistic, type SaveResult } from '@/lib/settings/optimistic';

/**
 * R81 — Lista de escolha única com ✓ (Aparência, Língua). Escolher guarda logo; se falhar, volta à anterior e diz
 * porquê. `onApplied` corre depois de guardar (mudar o tema, refrescar os textos).
 */
export function ChoiceList<T extends string>({
  name,
  legend,
  options,
  initial,
  save,
  onPreview,
  onApplied,
}: {
  name: string;
  legend: string;
  options: { value: T; label: string; hint?: string }[];
  initial: T;
  save: (v: T) => Promise<SaveResult>;
  onPreview?: (v: T) => void;
  onApplied?: (v: T) => void | Promise<void>;
}) {
  const t = useTranslations();
  const [value, setValue] = useState<T>(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const apply = (v: T) => {
    setValue(v);
    onPreview?.(v);
  };
  return (
    <fieldset className="mg-set-choice" aria-busy={pending}>
      <legend className="mg-visually-hidden">{legend}</legend>
      {options.map((o) => (
        <label key={o.value} className="mg-set-choice__option">
          <input
            className="mg-set-choice__input"
            type="radio"
            name={name}
            value={o.value}
            checked={value === o.value}
            onChange={() =>
              start(async () => {
                setError(null);
                const prev = value;
                const err = await saveOptimistic(o.value, prev, apply, save);
                if (err) return setError(t(err));
                await onApplied?.(o.value);
              })
            }
          />
          <span className="mg-set-choice__text">
            <span className="mg-set-choice__label">{o.label}</span>
            {o.hint && <span className="mg-set-choice__hint">{o.hint}</span>}
          </span>
          <Check className="mg-set-choice__check" size={20} strokeWidth={2} aria-hidden="true" />
        </label>
      ))}
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
