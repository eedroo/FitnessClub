import 'server-only';
import { db } from '@/lib/db';
import { weeklyFrequency } from './profile';
import { exerciseText, weeklySetsByMuscle, type WeeklyVolume } from './volume';

/**
 * Séries semanais por músculo planeadas num programa (todos os treinos ativos). Com `ownerId`, ajusta aos dias por
 * semana do perfil de treino do aluno. Só para o coach: na página do programa e na de cada treino.
 */
export async function programVolume(programId: string, ownerId: string | null): Promise<WeeklyVolume | null> {
  const [items, profile] = await Promise.all([
    db.workoutItem.findMany({
      where: { workout: { programId, archivedAt: null } },
      select: { targetSets: true, workoutId: true, exercise: { select: { id: true, names: true, primaryMuscles: true, secondaryMuscles: true } } },
    }),
    ownerId ? db.trainingProfile.findUnique({ where: { userId: ownerId }, select: { trainingDays: true, daysPerWeek: true } }) : null,
  ]);
  if (!items.length) return null;
  const days = (profile && weeklyFrequency(profile)) || null;
  return weeklySetsByMuscle(
    items.map((i) => ({ sets: i.targetSets, primary: i.exercise.primaryMuscles, secondary: i.exercise.secondaryMuscles, workoutId: i.workoutId, name: exerciseText(i.exercise.id, i.exercise.names) })),
    days,
  );
}
