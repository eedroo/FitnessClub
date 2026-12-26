'use client';

import { leaveDeleted } from '@/lib/go-back';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { archiveProgram, archiveWorkout } from '@/actions/fitness';
import { ActionMenu } from '@/components/ui/ActionMenu';
import type { ProgramAction, WorkoutAction } from '@/lib/fitness/open-views';

/** R52 — «…» do programa aberto: editar, reordenar treinos, arquivar (com a confirmação de sempre). */
export function ProgramMenu({ programId, name, actions, base }: { programId: string; name: string; actions: ProgramAction[]; base: string }) {
  const t = useTranslations('fitness.open');
  const tp = useTranslations('fitness.programs');
  const router = useRouter();
  return (
    <ActionMenu
      label={t('programMenu')}
      items={actions.map((a) =>
        a === 'archive'
          ? {
              key: a,
              label: tp('archive'),
              danger: true,
              onSelect: async () => {
                if (!window.confirm(tp('archiveConfirm', { name }))) return;
                await archiveProgram(programId);
                leaveDeleted(router, `/programs/${programId}`, '/programs');
              },
            }
          : { key: a, label: a === 'edit' ? tp('edit') : t('reorderWorkouts'), href: `${base}?${a}=1` },
      )}
    />
  );
}

/** R52 — «…» do treino aberto: reordenar, editar nome e notas, arquivar. */
export function WorkoutMenu({ workoutId, programId, name, actions, base }: { workoutId: string; programId: string; name: string; actions: WorkoutAction[]; base: string }) {
  const t = useTranslations('fitness.open');
  const tw = useTranslations('fitness.workouts');
  const router = useRouter();
  return (
    <ActionMenu
      label={t('workoutMenu')}
      items={actions.map((a) =>
        a === 'archive'
          ? {
              key: a,
              label: tw('archive'),
              danger: true,
              onSelect: async () => {
                if (!window.confirm(tw('archiveConfirm', { name }))) return;
                await archiveWorkout(workoutId);
                router.push(`/programs/${programId}`);
              },
            }
          : { key: a, label: a === 'edit' ? t('editNameNotes') : t('reorderExercises'), href: `${base}?${a}=1` },
      )}
    />
  );
}
