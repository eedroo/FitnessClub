'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { ExerciseMeasure } from '@/lib/fitness/types';
import type { TimeUnit } from '@/lib/fitness/duration';
import { formatDuration } from '@/lib/fitness/duration';
import { setDelta } from '@/lib/fitness/guided';
import type { LastPerformance } from '@/lib/fitness/types';
import { SetRow, useKg, useLoc, type SetValues } from './SetRow';
import type { ShownSet } from './SessionExerciseCard';
import { PrTrophy } from './PrTrophy';

/**
 * Um bloco por série: as feitas com o valor e ▲/▼ só se mudou contra a mesma série da última vez (subir em azul,
 * descer em cinza), a atual («agora») e as que faltam («a seguir»). Com mais de 4, a fila desliza na horizontal.
 * Tocar numa feita abre a correção (`SetRow` já em edição).
 */
export function SetBlocks({
  measure,
  unit,
  sets,
  last,
  planned,
  upcoming,
  onUpdate,
  onDelete,
}: {
  measure: ExerciseMeasure;
  unit: TimeUnit;
  sets: ShownSet[];
  last: LastPerformance | null;
  /** Séries planeadas (null no treino livre: só as feitas e a atual). */
  planned: number | null;
  /** Valor previsto de cada série (reps ou tempo), para «agora» e «a seguir». */
  upcoming: (SetValues | undefined)[];
  onUpdate: (setId: string, v: SetValues) => Promise<string | null>;
  onDelete: (setId: string) => Promise<void>;
}) {
  const t = useTranslations('fitness.guided');
  const kg = useKg();
  const loc = useLoc();
  const [editing, setEditing] = useState<string | null>(null);
  const total = Math.max(planned ?? 0, sets.length + 1);
  const value = (v: SetValues | undefined) =>
    !v ? '–' : v.durationSec != null ? (unit === 'min' ? `${formatDuration(v.durationSec, unit, loc)} ${t('minutes')}` : `${v.durationSec} ${t('seconds')}`) : String(v.reps ?? '–');
  const now = useRef<HTMLLIElement>(null);
  // A série atual fica sempre à vista quando a fila desliza.
  useEffect(() => {
    now.current?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  }, [sets.length]);
  const edit = sets.find((s) => s.id === editing);
  return (
    <>
      <ol className={`mg-set-blocks${total > 4 ? ' mg-set-blocks--scroll' : ''}`} aria-label={t('blocks')}>
        {Array.from({ length: total }, (_, i) => {
          const done = sets[i];
          if (done) {
            const d = setDelta(done, last?.sets[i]);
            const n = d ? (d.kind === 'kg' ? kg(Math.abs(d.delta)) : Math.abs(d.delta)) : null;
            return (
              <li key={done.id}>
                <button
                  type="button"
                  className={`mg-set-blocks__block mg-set-blocks__block--done${done.pending ? ' mg-set-blocks__block--pending' : ''}`}
                  aria-label={t('editHint', { n: i + 1, value: done.weightGrams != null ? `${kg(done.weightGrams)} kg × ${value(done)}` : value(done) })}
                  disabled={done.pending}
                  onClick={() => setEditing(done.id)}
                >
                  <span className="mg-set-blocks__value mg-num">
                    {value(done)}
                    {done.prKinds.length > 0 && <PrTrophy kinds={done.prKinds} fresh={done.fresh} size={14} />}
                  </span>
                  {d && n != null ? (
                    <span className={`mg-set-blocks__delta mg-num${d.delta > 0 ? ' mg-set-blocks__delta--up' : ''}`}>
                      <span aria-hidden="true">{d.delta > 0 ? '▲' : '▼'}</span> {n}
                      {d.kind === 'kg' ? ' kg' : ''}
                      <span className="mg-visually-hidden">{d.delta > 0 ? t('up', { n }) : t('down', { n })}</span>
                    </span>
                  ) : (
                    <span className="mg-set-blocks__delta" aria-hidden="true">
                      &nbsp;
                    </span>
                  )}
                </button>
              </li>
            );
          }
          const current = i === sets.length;
          return (
            <li key={`p${i}`} ref={current ? now : undefined}>
              <span className={`mg-set-blocks__block ${current ? 'mg-set-blocks__block--now' : 'mg-set-blocks__block--next'}`} aria-current={current ? 'step' : undefined}>
                <span className="mg-set-blocks__value mg-num">{value(upcoming[i])}</span>
                <span className="mg-set-blocks__state">{current ? t('now') : t('upNext')}</span>
              </span>
            </li>
          );
        })}
      </ol>
      {edit && (
        <div className="mg-set-blocks__edit" role="dialog" aria-modal="true" aria-label={t('editHint', { n: sets.indexOf(edit) + 1, value: value(edit) })}>
          <ol className="mg-set-blocks__edit-card">
            <SetRow
              key={edit.id}
              n={sets.indexOf(edit) + 1}
              measure={measure}
              unit={unit}
              values={edit}
              initialEditing
              onClose={() => setEditing(null)}
              onSave={(v) => onUpdate(edit.id, v)}
              onDelete={() => onDelete(edit.id)}
            />
          </ol>
        </div>
      )}
    </>
  );
}
