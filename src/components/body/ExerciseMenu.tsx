'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { archiveCustomExercise } from '@/actions/fitness';
import { leaveDeleted } from '@/lib/go-back';
import { ActionMenu, type ActionMenuItem } from '@/components/ui/ActionMenu';
import type { ExerciseMenuKey } from '@/lib/fitness/exercise-view';
import { ADD_TO_WORKOUT_EVENT } from './AddToWorkout';

export const NOTE_EVENT = 'mg-ex:note';
export const MOVE_EVENT = 'mg-ex:move';
export const DOUBLE_EVENT = 'mg-ex:double';

/**
 * R73 — «…» do exercício, só com o possível (`exerciseMenu`): adicionar a um treino, escrever ou editar a nota,
 * editar e arquivar (só os meus) e «Corrigir o histórico» (mover; dobrar só com dois halteres, e depois diz que já foi
 * feito). As condições, avisos e confirmações são as de antes.
 */
export function ExerciseMenu({ id, name, keys, hasNote, doubled }: { id: string; name: string; keys: ExerciseMenuKey[]; hasNote: boolean; doubled: boolean }) {
  const t = useTranslations('fitness');
  const router = useRouter();
  const [, start] = useTransition();
  const fire = (event: string) => () => window.dispatchEvent(new Event(event));
  const all: Record<ExerciseMenuKey, ActionMenuItem> = {
    add: { key: 'add', label: t('exercises.addTo'), onSelect: fire(ADD_TO_WORKOUT_EVENT) },
    note: { key: 'note', label: hasNote ? t('exerciseMenu.editNote') : t('exerciseMenu.writeNote'), onSelect: fire(NOTE_EVENT) },
    edit: { key: 'edit', label: t('custom.edit'), href: `/exercises/${encodeURIComponent(id)}/edit` },
    archive: {
      key: 'archive',
      label: t('custom.archive'),
      danger: true,
      onSelect: () =>
        start(async () => {
          if (!window.confirm(t('custom.archiveConfirm', { name }))) return;
          await archiveCustomExercise(id);
          leaveDeleted(router, `/exercises/${encodeURIComponent(id)}`, '/exercises?tab=mine');
        }),
    },
    move: { key: 'move', label: t('exerciseMenu.move'), hint: t('exerciseMenu.moveHint'), onSelect: fire(MOVE_EVENT) },
    double: doubled
      ? { key: 'double', label: t('doubleLoad.button'), hint: t('doubleLoad.done'), disabled: true }
      : { key: 'double', label: t('doubleLoad.button'), hint: t('exerciseMenu.doubleHint'), onSelect: fire(DOUBLE_EVENT) },
  };
  return <ActionMenu label={t('exerciseMenu.label')} items={keys.map((k) => all[k])} />;
}
