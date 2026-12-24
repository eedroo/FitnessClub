/**
 * R52 — Programa e treino abertos (puro, testado): o tempo do treino, o resumo e que ações cada pessoa vê nos menus
 * «…». Num programa do coach, o aluno só lê: as ações que não pode fazer não aparecem (e, sem ações, nem o menu).
 */

/** Tempo do treino: a mediana das últimas três sessões terminadas deste treino, em minutos; sem nenhuma, `null`. */
export function workoutMinutes(sessions: { startedAt: Date; endedAt: Date | null }[]): number | null {
  const mins = sessions
    .slice(0, 3)
    .filter((s) => s.endedAt && s.endedAt > s.startedAt)
    .map((s) => (s.endedAt!.getTime() - s.startedAt.getTime()) / 60_000)
    .sort((a, b) => a - b);
  if (!mins.length) return null;
  const mid = Math.floor(mins.length / 2);
  const median = mins.length % 2 ? mins[mid]! : (mins[mid - 1]! + mins[mid]!) / 2;
  return Math.max(1, Math.round(median));
}

/** Exercícios e séries planeadas (um exercício sem nº de séries conta uma). */
export function workoutSummary(items: { targetSets: number | null }[]): { exercises: number; sets: number } {
  return { exercises: items.length, sets: items.reduce((n, i) => n + (i.targetSets ?? 1), 0) };
}

export type ProgramAction = 'edit' | 'reorder' | 'archive';
/** Menu do programa aberto: só para quem pode editar; reordenar só com dois treinos ou mais. */
export function programActions(p: { readOnly: boolean; workouts: number }): ProgramAction[] {
  if (p.readOnly) return [];
  return ['edit', ...(p.workouts > 1 ? (['reorder'] as const) : []), 'archive'];
}

export type WorkoutAction = 'reorder' | 'edit' | 'archive';
/** Menu do topo do treino aberto. */
export function workoutActions(w: { readOnly: boolean; items: number }): WorkoutAction[] {
  if (w.readOnly) return [];
  return [...(w.items > 1 ? (['reorder'] as const) : []), 'edit', 'archive'];
}

export type ItemAction = 'editTarget' | 'replace' | 'remove' | 'requestSwap' | 'changeSwap';
/** Menu de cada exercício: quem edita troca e remove; o aluno num programa do coach só pede (ou muda) a troca. */
export function itemActions(i: { readOnly: boolean; canSwap: boolean; pendingSwap: string | null }): ItemAction[] {
  if (!i.readOnly) return ['editTarget', 'replace', 'remove'];
  if (i.canSwap) return [i.pendingSwap ? 'changeSwap' : 'requestSwap'];
  return [];
}
