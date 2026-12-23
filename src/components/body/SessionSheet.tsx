'use client';

import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { itemState } from '@/lib/fitness/guided';
import { ExerciseThumb } from './ExerciseThumb';

export interface SheetItem {
  id: string;
  name: string;
  thumb: string | null;
  targetSets: number | null;
  done: number;
}

/**
 * «Ver tudo»: todos os exercícios e o estado de cada um; tocar muda para ele (máquina ocupada) sem perder a ordem.
 * Aqui ficam também adicionar exercício, as notas da sessão, descartar (só sem séries) e «Terminar treino».
 */
export function SessionSheet({
  items,
  current,
  notes,
  canDiscard,
  onPick,
  onAdd,
  onNotes,
  onNotesBlur,
  onDiscard,
  onFinish,
  onClose,
}: {
  items: SheetItem[];
  current: string | null;
  notes: string;
  canDiscard: boolean;
  onPick: (id: string) => void;
  onAdd: () => void;
  onNotes: (v: string) => void;
  onNotesBlur: () => void;
  onDiscard: () => void;
  onFinish: () => void;
  onClose: () => void;
}) {
  const t = useTranslations('fitness.guided');
  const ts = useTranslations('fitness.session');
  return (
    <div className="mg-session-sheet" role="dialog" aria-modal="true" aria-label={t('sheet.title')}>
      <div className="mg-session-sheet__panel">
        <header className="mg-session-sheet__head">
          <h2 className="mg-session-sheet__title">{t('sheet.title')}</h2>
          <button type="button" className="mg-guided__icon-btn" aria-label={t('sheet.close')} onClick={onClose}>
            <X size={22} strokeWidth={2} aria-hidden="true" />
          </button>
        </header>
        <ol className="mg-session-sheet__list">
          {items.map((i, k) => {
            const state = itemState(i, current);
            return (
              <li key={i.id}>
                <button type="button" className={`mg-session-sheet__row mg-session-sheet__row--${state}`} aria-label={t('sheet.jump', { name: i.name })} aria-current={state === 'current' ? 'step' : undefined} onClick={() => onPick(i.id)}>
                  <span className="mg-session-sheet__n mg-num" aria-hidden="true">{k + 1}</span>
                  <ExerciseThumb src={i.thumb} className="mg-session-sheet__thumb" />
                  <span className="mg-session-sheet__text">
                    <span className="mg-session-sheet__name">{i.name}</span>
                    <span className="mg-session-sheet__meta mg-num">
                      {i.targetSets != null ? t('sheet.sets', { done: i.done, total: i.targetSets }) : t('sheet.setsFree', { n: i.done })}
                    </span>
                  </span>
                  <span className={`mg-session-sheet__state mg-session-sheet__state--${state}`}>{t(`sheet.state.${state}`)}</span>
                </button>
              </li>
            );
          })}
        </ol>
        <Button variant="subtle" block onClick={onAdd}>
          {t('empty.cta')}
        </Button>
        <label className="mg-session-sheet__notes">
          {ts('notes')}
          <textarea className="mg-input" rows={2} maxLength={1000} value={notes} onChange={(e) => onNotes(e.target.value)} onBlur={onNotesBlur} />
        </label>
        {canDiscard && (
          <Button variant="danger" block onClick={onDiscard}>
            {ts('discard')}
          </Button>
        )}
        <Button block onClick={onFinish}>
          {t('finish.cta')}
        </Button>
      </div>
    </div>
  );
}
