import type { ExerciseMeasure } from '@prisma/client';
import type { FreeWeightLoad } from '@/lib/fitness/load';
import { suggestProgression, type ProgressionSuggestion } from '@/lib/fitness/progression';

/**
 * Revisão de um treino do aluno pelo coach (puro): por exercício, o alvo do programa, o que a app sugeria para esse dia
 * (a progressão dupla a partir da vez anterior), como ficaram as séries face à faixa de reps e o que a app vai sugerir
 * na próxima vez. Serve o ecrã do coach e os factos do comentário pela IA.
 */

export interface ReviewTarget {
  sets: number | null;
  repsMin: number | null;
  repsMax: number | null;
  sec: number | null;
  restSec: number | null;
}

type SetVals = { reps: number | null; weightGrams: number | null; durationSec: number | null };

export type RangeVerdict = 'in-range' | 'below' | 'above' | 'mixed';

export interface ExerciseReview {
  target: ReviewTarget | null;
  /** O que a app sugeria para este treino (a partir da vez anterior). */
  planned: ProgressionSuggestion | null;
  done: number;
  /** Séries do alvo que ficaram por fazer. */
  missing: number;
  below: number;
  above: number;
  verdict: RangeVerdict | null;
  /** O que a app vai sugerir na próxima vez. */
  next: ProgressionSuggestion | null;
}

export function reviewExercise(i: {
  measure: ExerciseMeasure;
  equipment: string | null;
  load?: FreeWeightLoad | null;
  target: ReviewTarget | null;
  sets: SetVals[];
  previous: SetVals[] | null;
}): ExerciseReview {
  const t = i.target;
  const target = t ? { sets: t.sets, repsMin: t.repsMin, repsMax: t.repsMax } : null;
  const planned = target && i.previous?.length ? suggestProgression({ measure: i.measure, equipment: i.equipment, load: i.load, last: { date: '2000-01-01', sets: i.previous }, target }) : null;
  const next = target ? suggestProgression({ measure: i.measure, equipment: i.equipment, load: i.load, last: { date: '2000-01-01', sets: i.sets }, target }) : null;
  const done = i.sets.length;
  const missing = t?.sets ? Math.max(0, t.sets - done) : 0;
  const min = t?.repsMin ?? t?.repsMax ?? null;
  const max = t?.repsMax ?? t?.repsMin ?? null;
  const reps = i.sets.map((s) => s.reps).filter((r): r is number => r != null);
  const below = min != null && i.measure !== 'DURATION' ? reps.filter((r) => r < min).length : 0;
  const above = max != null && i.measure !== 'DURATION' ? reps.filter((r) => r > max).length : 0;
  const verdict: RangeVerdict | null =
    min == null || !reps.length || i.measure === 'DURATION' ? null : below && above ? 'mixed' : below ? 'below' : above ? 'above' : 'in-range';
  return { target: t, planned, done, missing, below, above, verdict, next };
}
