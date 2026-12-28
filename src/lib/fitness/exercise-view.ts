/**
 * R73 — Exercício aberto (puro, testado): o resumo de cada dia do histórico, a diferença da Evolução para a primeira
 * sessão, quantos recordes por peso se mostram e o que entra no menu «…».
 */

export interface DaySet {
  reps: number | null;
  weightGrams: number | null;
  durationSec: number | null;
}

/**
 * «12 · 11 · 11 × 160 kg» (mesma carga), «12 × 160 · 10 × 150 kg» (cargas diferentes), «12 · 10 reps» (sem carga)
 * ou «60 · 45 s» (tempo). `kg` formata gramas no locale; `time` formata segundos com a unidade.
 */
export function daySummary(sets: DaySet[], kg: (g: number) => string, time: (sec: number) => string, repsWord: (list: string) => string): string {
  if (!sets.length) return '';
  if (sets.every((s) => s.durationSec != null)) return time(-1).replace('{list}', sets.map((s) => time(s.durationSec!)).join(' · '));
  const loads = sets.map((s) => s.weightGrams ?? 0);
  const reps = sets.map((s) => String(s.reps ?? 0));
  if (loads.every((g) => g === 0)) return repsWord(reps.join(' · '));
  if (loads.every((g) => g === loads[0])) return `${reps.join(' · ')} × ${kg(loads[0]!)} kg`;
  return `${sets.map((s, i) => `${reps[i]} × ${kg(loads[i]!)}`).join(' · ')} kg`;
}

/** Evolução: o valor da última sessão e a diferença (absoluta e em %) para a primeira, com quantas sessões. */
export function progressDelta(values: number[]): { now: number; diff: number; pct: number | null; sessions: number } | null {
  if (!values.length) return null;
  const first = values[0]!;
  const now = values[values.length - 1]!;
  return { now, diff: now - first, pct: first > 0 ? ((now - first) / first) * 100 : null, sessions: values.length };
}

/** Recordes por peso: cinco à vista e o resto em «Ver todos». */
export function splitFive<T>(list: T[], n = 5): { shown: T[]; hidden: T[] } {
  return { shown: list.slice(0, n), hidden: list.slice(n) };
}

export type ExerciseMenuKey = 'add' | 'note' | 'edit' | 'archive' | 'move' | 'double';

/** O menu «…» só com o que é possível, pelas mesmas condições de antes. */
export function exerciseMenu(o: { custom: boolean; archived: boolean; workouts: number; hasHistory: boolean; pair: boolean }): ExerciseMenuKey[] {
  const keys: ExerciseMenuKey[] = [];
  if (!o.archived && o.workouts > 0) keys.push('add');
  keys.push('note');
  if (o.custom && !o.archived) keys.push('edit', 'archive');
  if (o.hasHistory) keys.push('move');
  if (o.hasHistory && o.pair) keys.push('double');
  return keys;
}
