'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { addWorkoutItems, replaceWorkoutItem } from '@/actions/fitness';
import { requestExerciseSwap } from '@/actions/coach';
import type { ExerciseView } from '@/lib/fitness/types';
import { Button } from '@/components/ui/Button';
import { ExercisePicker } from './ExercisePicker';
import { WorkoutItemRow, type WorkoutItemView } from './WorkoutItemRow';
import type { DateISO } from '@/lib/dates';

/** Exercícios do treino com "Adicionar exercícios" e "Trocar" (folha de pesquisa). */
export function WorkoutItems({
  workoutId,
  items,
  exercises,
  readOnly = false,
  coachNote = false,
  swaps,
  menu = false,
  reorder = false,
  today,
  coachSwaps,
  liveConfirm,
}: {
  workoutId: string;
  items: WorkoutItemView[];
  exercises: ExerciseView[];
  /** Programa prescrito: só a lista, sem adicionar, trocar nem editar. */
  readOnly?: boolean;
  /** O coach a editar (campo da dica para o aluno). */
  coachNote?: boolean;
  /** Aluno num programa do coach: pode pedir trocas (item → exercício já pedido, à espera do coach). */
  swaps?: Record<string, string>;
  /** R52 (vista do atleta): ações de cada exercício no menu «…». */
  menu?: boolean;
  /** R52: modo reordenar. */
  reorder?: boolean;
  today?: DateISO;
  /** R64: o coach vê os pedidos de troca do aluno na linha do exercício, com Aprovar/Recusar. */
  coachSwaps?: Record<string, { id: string; to: string; reason: string | null }>;
  /** R76: o aluno está a treinar este treino agora: retirar ou trocar pede confirmação (as séries feitas ficam). */
  liveConfirm?: { remove: string; replace: string };
}) {
  const t = useTranslations('fitness.workouts');
  const ts = useTranslations('coach.swap');
  const te = useTranslations();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [replacing, setReplacing] = useState<string | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [swapMsg, setSwapMsg] = useState<string | null>(null);
  const ids = items.map((i) => i.id);
  const to = useTranslations('fitness.open');
  const [moved, setMoved] = useState('');
  return (
    <>
      {items.length ? (
        <ul className="mg-workout-items">
          {items.map((item, i) => (
            <WorkoutItemRow
              key={item.id}
              workoutId={workoutId}
              item={item}
              ids={ids}
              index={i}
              readOnly={readOnly}
              coachNote={coachNote}
              onReplace={readOnly ? undefined : () => (!liveConfirm || window.confirm(liveConfirm.replace)) && setReplacing(item.id)}
              confirmRemove={liveConfirm?.remove}
              onRequestSwap={swaps ? () => setAsking(item.id) : undefined}
              pendingSwap={swaps?.[item.id] ?? null}
              coachSwap={coachSwaps?.[item.id] ?? null}
              menu={menu}
              reorder={reorder}
              today={today}
              onMoved={(n) => setMoved(to('moved', { name: item.exercise.name, n: n + 1, total: items.length }))}
            />
          ))}
        </ul>
      ) : (
        <p className="mg-body-empty">{t('noItems')}</p>
      )}
      {menu && (
        <p className="mg-visually-hidden" role="status" aria-live="polite">
          {moved}
        </p>
      )}
      {swapMsg && (
        <p className="mg-form__status" role="status">
          {swapMsg}
        </p>
      )}
      {swaps && (
        <ExercisePicker
          exercises={exercises}
          open={asking !== null}
          multiple={false}
          onClose={() => setAsking(null)}
          confirmLabel={ts('confirm')}
          onConfirm={async (sel) => {
            if (asking && sel[0]) {
              const res = await requestExerciseSwap(asking, sel[0]);
              setSwapMsg(res.ok ? ts(res.data.status) : te(res.error));
            }
            setAsking(null);
            router.refresh();
          }}
        />
      )}
      {readOnly || reorder ? null : (
        <>
      <Button variant="subtle" onClick={() => setOpen(true)}>
        {t('addExercises')}
      </Button>
      <ExercisePicker
        exercises={exercises}
        open={open}
        recent={!coachNote}
        onClose={() => setOpen(false)}
        confirmLabel={t('add')}
        onConfirm={async (sel) => {
          await addWorkoutItems(workoutId, sel);
          router.refresh();
        }}
      />
      {/* Trocar um exercício por outro, mantendo séries, reps e descanso (e a nota, se o novo não tiver). */}
      <ExercisePicker
        exercises={exercises}
        open={replacing !== null}
        multiple={false}
        recent={!coachNote}
        onClose={() => setReplacing(null)}
        confirmLabel={t('replace')}
        onConfirm={async (sel) => {
          if (replacing && sel[0]) await replaceWorkoutItem(replacing, sel[0]);
          setReplacing(null);
          router.refresh();
        }}
      />
        </>
      )}
    </>
  );
}
