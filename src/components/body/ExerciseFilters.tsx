'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronDown } from 'lucide-react';
import type { ExerciseView } from '@/lib/fitness/types';
import { applyFilters, filterOptions, type ExerciseFilters as Filters, type FilterKey } from '@/lib/fitness/exercise-browse';
import { BottomSheet } from '@/components/ui/BottomSheet';

export type ExerciseFilterState = Filters;

const NS = { muscle: 'muscles', equipment: 'equipment', category: 'categories' } as const;

/**
 * R72 — Três filtros (músculo, equipamento, categoria). Cada um abre uma folha com as opções que existem na lista e
 * «Todos», uma escolha de cada vez; o botão da folha diz quantos exercícios vão aparecer. Em uso, mostra o valor.
 */
export function ExerciseFilters({ exercises, query = '', value, onChange }: { exercises: ExerciseView[]; query?: string; value: Filters; onChange: (v: Filters) => void }) {
  const t = useTranslations('fitness');
  const [open, setOpen] = useState<FilterKey | null>(null);
  const [draft, setDraft] = useState('');
  const label = (key: FilterKey, k: string) => (t.has(`${NS[key]}.${k}`) ? t(`${NS[key]}.${k}`) : k);
  const count = open ? applyFilters(exercises, query, { ...value, [open]: draft }).length : 0;
  const show = (key: FilterKey) => {
    setDraft(value[key]);
    setOpen(key);
  };
  return (
    <>
      <div className="mg-ex-filters">
        {(['muscle', 'equipment', 'category'] as const).map((key) => (
          <button key={key} type="button" className={value[key] ? 'mg-ex-filters__chip mg-ex-filters__chip--on' : 'mg-ex-filters__chip'} aria-haspopup="dialog" onClick={() => show(key)}>
            <span className="mg-visually-hidden">{t(`filters.${key}`)}: </span>
            <span className="mg-ex-filters__value">{value[key] ? label(key, value[key]) : t(`filters.${key}`)}</span>
            <ChevronDown size={16} aria-hidden="true" />
          </button>
        ))}
      </div>
      <BottomSheet
        open={open !== null}
        onClose={() => setOpen(null)}
        title={open ? t(`filters.${open}`) : ''}
        footer={
          <button
            type="button"
            className="mg-btn mg-btn--primary mg-btn--block"
            onClick={() => {
              if (open) onChange({ ...value, [open]: draft });
              setOpen(null);
            }}
          >
            {t('filters.show', { n: count })}
          </button>
        }
      >
        {open && (
          <div className="mg-ex-filters__options" role="radiogroup" aria-label={t(`filters.${open}`)}>
            {['', ...filterOptions(exercises, open).sort((a, b) => label(open, a).localeCompare(label(open, b)))].map((k) => (
              <button key={k || 'all'} type="button" role="radio" aria-checked={draft === k} className="mg-chip-toggle" onClick={() => setDraft(k)}>
                {k ? label(open, k) : t('filters.all')}
              </button>
            ))}
          </div>
        )}
      </BottomSheet>
    </>
  );
}
