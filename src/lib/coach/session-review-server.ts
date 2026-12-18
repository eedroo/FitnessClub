import 'server-only';
import { freeWeightLoad } from '@/lib/fitness/load';
import { db } from '@/lib/db';
import type { SessionSummary } from '@/lib/fitness/queries';
import { reviewExercise, type ExerciseReview, type ReviewTarget } from './session-review';

/**
 * Alvos do treino (os atuais do programa) de cada exercício de uma sessão, e a revisão de cada um. Treino livre ou
 * exercício acrescentado na sessão: sem alvo.
 */
export async function sessionReviews(summary: SessionSummary): Promise<Record<string, ExerciseReview>> {
  const s = await db.fitnessSession.findUnique({ where: { id: summary.id }, select: { workoutId: true } });
  const items = s?.workoutId
    ? await db.workoutItem.findMany({
        where: { workoutId: s.workoutId },
        orderBy: { order: 'asc' },
        select: { exerciseId: true, targetSets: true, targetRepsMin: true, targetRepsMax: true, targetSec: true, restSec: true },
      })
    : [];
  const targets = new Map<string, ReviewTarget>();
  for (const i of items) {
    if (!targets.has(i.exerciseId)) targets.set(i.exerciseId, { sets: i.targetSets, repsMin: i.targetRepsMin, repsMax: i.targetRepsMax, sec: i.targetSec, restSec: i.restSec });
  }
  return Object.fromEntries(
    summary.byExercise.map((g) => [
      g.exercise.id,
      reviewExercise({ measure: g.exercise.measure, equipment: g.exercise.equipment, load: freeWeightLoad(g.exercise), target: targets.get(g.exercise.id) ?? null, sets: g.sets, previous: g.previous?.sets ?? null }),
    ]),
  );
}
