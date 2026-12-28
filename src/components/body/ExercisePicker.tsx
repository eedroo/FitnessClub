'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Plus, Search, X } from 'lucide-react';
import { recentExerciseIds } from '@/actions/fitness';
import { NO_FILTERS, pickerGroups, toggleOrdered, type ExerciseFilters as Filters } from '@/lib/fitness/exercise-browse';
import type { ExerciseView } from '@/lib/fitness/types';
import { Button } from '@/components/ui/Button';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ExerciseThumb } from './ExerciseThumb';
import { ExerciseFilters } from './ExerciseFilters';
import { CustomExerciseForm, type CreatedExercise } from './CustomExerciseForm';
import { useExerciseMeta } from './ExerciseList';

const MAX_SHOWN = 80;

interface ExercisePickerProps {
  exercises: ExerciseView[];
  open: boolean;
  onClose: () => void;
  onConfirm: (ids: string[]) => Promise<void> | void;
  confirmLabel: string;
  multiple?: boolean;
  /** «Feitos há pouco» da pessoa; `false` quando o coach escolhe para um aluno. */
  recent?: boolean;
}

/**
 * R72 — Escolher exercícios (o mesmo nos quatro sítios: juntar ao treino, trocar, juntar à sessão, mover o histórico).
 * Grupos «Os meus», «Feitos há pouco» e «Biblioteca», sem repetidos; com pesquisa ou filtros, uma lista só. Em escolha
 * múltipla, os números dizem a ordem de entrada (é a ordem em que são adicionados) e o botão fica fixo em baixo. O
 * «+» cria um exercício numa folha por cima, já com o nome da pesquisa, e volta com ele escolhido. Fechar sem
 * confirmar não muda nada.
 */
export function ExercisePicker({ exercises, open, onClose, onConfirm, confirmLabel, multiple = true, recent = true }: ExercisePickerProps) {
  const t = useTranslations('fitness');
  const metaOf = useExerciseMeta();
  const ref = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [recentIds, setRecentIds] = useState<string[] | null>(null);
  const router = useRouter();
  // Criados aqui: entram já na lista e escolhidos (o servidor actualiza a lista no refresh).
  const [created, setCreated] = useState<ExerciseView[]>([]);
  const [creating, setCreating] = useState(false);
  const all = useMemo(() => [...created.filter((c) => !exercises.some((e) => e.id === c.id)), ...exercises], [created, exercises]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
    if (open && recent && recentIds === null) {
      setRecentIds([]);
      void recentExerciseIds().then(setRecentIds, () => setRecentIds([]));
    }
  }, [open, recent, recentIds]);

  // Com o teclado do iPhone aberto, a folha encolhe para a parte visível (a lista e o botão ficam à vista).
  useEffect(() => {
    const vv = window.visualViewport;
    const d = ref.current;
    if (!open || !vv || !d) return;
    const fit = () => d.style.setProperty('--mg-picker-h', `${Math.round(vv.height)}px`);
    fit();
    vv.addEventListener('resize', fit);
    return () => {
      vv.removeEventListener('resize', fit);
      d.style.removeProperty('--mg-picker-h');
    };
  }, [open]);

  const groups = useMemo(() => pickerGroups(all, recent ? (recentIds ?? []) : [], query, filters), [all, recent, recentIds, query, filters]);

  const reset = () => {
    setSelected([]);
    setQuery('');
    setFilters(NO_FILTERS);
    setCreating(false);
  };
  const close = () => {
    reset();
    onClose();
  };

  const onCreated = (e: CreatedExercise) => {
    const view: ExerciseView = {
      id: e.id,
      source: 'CUSTOM',
      name: e.name,
      nameEn: e.name,
      category: e.measure === 'DURATION' ? 'stretching' : 'strength',
      measure: e.measure,
      primaryMuscles: e.primaryMuscles,
      secondaryMuscles: [],
      equipment: e.equipment,
      thumb: null,
    };
    setCreated((c) => [view, ...c]);
    setSelected((s) => (multiple ? [...s, e.id] : [e.id]));
    setCreating(false);
    setQuery('');
    router.refresh();
  };

  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm(selected);
      reset();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  let shown = 0;
  return (
    <dialog ref={ref} className="mg-ex-picker" onClose={(e) => e.target === e.currentTarget && close()} aria-labelledby="ex-picker-title">
      <div className="mg-ex-picker__inner">
        <div className="mg-ex-picker__bar">
          <button type="button" className="mg-sheet-head__close" aria-label={t('picker.cancel')} onClick={close}>
            <X size={20} aria-hidden="true" />
          </button>
          <h2 id="ex-picker-title" className="mg-ex-picker__title">
            {multiple ? t('picker.title') : t('picker.titleOne')}
          </h2>
          <button type="button" className="mg-sheet-head__close mg-ex-picker__plus" aria-label={t('custom.newAria')} onClick={() => setCreating(true)}>
            <Plus size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="mg-ex-picker__head">
          <div className="mg-student-search">
            <Search className="mg-student-search__icon" size={18} aria-hidden="true" />
            <input type="search" className="mg-student-search__input" value={query} placeholder={t('picker.search')} aria-label={t('picker.search')} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <ExerciseFilters exercises={all} query={query} value={filters} onChange={setFilters} />
        </div>
        <div className="mg-ex-picker__scroll">
          {groups.map((g) => {
            const room = Math.max(0, MAX_SHOWN - shown);
            const items = g.items.slice(0, room);
            shown += items.length;
            if (!items.length) return null;
            return (
              <section key={g.key} className="mg-ex-picker__group" aria-labelledby={`ex-picker-${g.key}`}>
                <h3 id={`ex-picker-${g.key}`} className={g.key === 'results' ? 'mg-visually-hidden' : 'mg-ex-picker__group-title'}>
                  {t(`picker.groups.${g.key}`)}
                </h3>
                <ul className="mg-ex-picker__list">
                  {items.map((e) => {
                    const pos = selected.indexOf(e.id);
                    const on = pos >= 0;
                    return (
                      <li key={e.id}>
                        <button
                          type="button"
                          className={on ? 'mg-ex-picker__item mg-ex-picker__item--selected' : 'mg-ex-picker__item'}
                          aria-pressed={on}
                          aria-label={on && multiple ? t('picker.itemOrder', { name: e.name, n: pos + 1 }) : undefined}
                          onClick={() => setSelected((s) => toggleOrdered(s, e.id, multiple))}
                        >
                          <ExerciseThumb src={e.thumb} />
                          <span className="mg-ex-row__text">
                            <span className="mg-ex-row__name">{e.name}</span>
                            <span className="mg-ex-row__meta">{metaOf(e)}</span>
                          </span>
                          <span className={on ? 'mg-ex-picker__mark mg-ex-picker__mark--on' : 'mg-ex-picker__mark'} aria-hidden="true">
                            {on && multiple ? pos + 1 : null}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
          {groups.reduce((n, g) => n + g.items.length, 0) > MAX_SHOWN && <p className="mg-ex-picker__more">{t('picker.more', { n: groups.reduce((n, g) => n + g.items.length, 0) - MAX_SHOWN })}</p>}
          {!groups.some((g) => g.items.length) && <p className="mg-body-empty">{t('picker.none')}</p>}
        </div>
        <div className="mg-ex-picker__footer">
          <Button className="mg-btn--primary mg-btn--block" disabled={!selected.length} loading={busy} onClick={confirm}>
            {multiple && selected.length ? t('picker.addN', { n: selected.length }) : confirmLabel}
          </Button>
        </div>
      </div>
      <BottomSheet open={creating} onClose={() => setCreating(false)} title={t('custom.newTitle')} className="mg-ex-picker__create">
        <CustomExerciseForm key={String(creating)} initialName={query.trim()} onCreated={onCreated} />
      </BottomSheet>
    </dialog>
  );
}
