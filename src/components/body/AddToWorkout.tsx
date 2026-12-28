'use client';

import { useEffect, useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';
import { addWorkoutItems } from '@/actions/fitness';
import { Button } from '@/components/ui/Button';
import { BottomSheet } from '@/components/ui/BottomSheet';

export const ADD_TO_WORKOUT_EVENT = 'mg-ex:add-to-workout';

/**
 * R73 — «Adicionar a um treino»: botão à vista que abre uma folha com os treinos por programa (os mesmos de antes);
 * acrescenta o exercício no fim do escolhido. O menu «…» abre a mesma folha. Sem treinos que possa editar, não aparece.
 */
export function AddToWorkout({ exerciseId, workouts }: { exerciseId: string; workouts: { id: string; name: string; program: string }[] }) {
  const t = useTranslations('fitness.exercises');
  const [open, setOpen] = useState(false);
  const [workoutId, setWorkoutId] = useState(workouts[0]?.id ?? '');
  const [done, setDone] = useState<string | null>(null);
  const [pending, start] = useTransition();
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(ADD_TO_WORKOUT_EVENT, show);
    return () => window.removeEventListener(ADD_TO_WORKOUT_EVENT, show);
  }, []);
  if (!workouts.length) return null;
  const programs = [...new Set(workouts.map((w) => w.program))];
  const picked = workouts.find((w) => w.id === workoutId);
  return (
    <>
      <button
        type="button"
        className="mg-btn mg-btn--subtle mg-btn--block mg-ex-action"
        onClick={() => {
          setDone(null);
          setOpen(true);
        }}
      >
        <Plus size={18} aria-hidden="true" /> {t('addTo')}
      </button>
      {done && (
        <p className="mg-form__status" role="status">
          {done}
        </p>
      )}
      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title={t('addTo')}
        footer={
          <Button
            className="mg-btn--primary mg-btn--block"
            loading={pending}
            disabled={!picked}
            onClick={() =>
              start(async () => {
                const res = await addWorkoutItems(workoutId, [exerciseId]);
                if (res.ok && picked) setDone(t('addedTo', { workout: picked.name }));
                setOpen(false);
              })
            }
          >
            {t('addConfirm')}
          </Button>
        }
      >
        <div className="mg-add-to-workout" role="radiogroup" aria-label={t('addTo')}>
          {programs.map((p) => (
            <section key={p} className="mg-add-to-workout__program" aria-label={p}>
              <h3 className="mg-add-to-workout__title">{p}</h3>
              {workouts
                .filter((w) => w.program === p)
                .map((w) => (
                  <label key={w.id} className="mg-add-to-workout__option">
                    <input type="radio" name="add-to-workout" value={w.id} checked={w.id === workoutId} onChange={() => setWorkoutId(w.id)} />
                    <span>{w.name}</span>
                  </label>
                ))}
            </section>
          ))}
        </div>
      </BottomSheet>
    </>
  );
}
