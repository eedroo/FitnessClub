/**
 * R53 — Sessões (puro, testado): filtro do endereço, totais de cada mês (vindos da base de dados, agregados; nunca da
 * lista, que traz só as últimas linhas), tempo total legível, linha das séries e o destaque de cada exercício.
 */

export type HistoryType = 'all' | 'workouts' | 'activities';
export const HISTORY_PAGE = 200;

export function historyType(v: string | undefined): HistoryType {
  return v === 'workouts' || v === 'activities' ? v : 'all';
}

/** «Mostrar mais antigas»: `?more=N` (páginas de 200), entre 1 e 20. */
export function historyPages(v: string | undefined): number {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n >= 1 ? Math.min(20, n) : 1;
}

export interface MonthAgg {
  month: string; // YYYY-MM
  count: number;
  sec: number;
}
export interface MonthTotals {
  workouts: number;
  activities: number;
  sec: number;
}

/** Junta os agregados por mês; com filtro, só o tipo escolhido conta (incluindo o tempo). */
export function monthTotals(sessions: MonthAgg[], activities: MonthAgg[], type: HistoryType): Map<string, MonthTotals> {
  const out = new Map<string, MonthTotals>();
  const get = (m: string) => out.get(m) ?? (out.set(m, { workouts: 0, activities: 0, sec: 0 }), out.get(m)!);
  if (type !== 'activities')
    for (const r of sessions) {
      const t = get(r.month);
      t.workouts += r.count;
      t.sec += r.sec;
    }
  if (type !== 'workouts')
    for (const r of activities) {
      const t = get(r.month);
      t.activities += r.count;
      t.sec += r.sec;
    }
  return out;
}

/** Tempo total: abaixo de uma hora em minutos, depois em horas inteiras. */
export function totalTime(sec: number): { unit: 'min' | 'h'; n: number } {
  const min = Math.round(sec / 60);
  return min < 60 ? { unit: 'min', n: min } : { unit: 'h', n: Math.round(sec / 3600) };
}

type SetVals = { reps: number | null; weightGrams: number | null; durationSec: number | null };

/**
 * Destaque de um exercício contra a última vez: a carga máxima, se mudou; senão as repetições (ou o tempo); senão «igual».
 * Sem última vez, «primeira vez».
 */
export type ExerciseHeadline = { kind: 'first' } | { kind: 'same' } | { kind: 'kg'; delta: number } | { kind: 'reps'; delta: number } | { kind: 'sec'; delta: number };

export function exerciseHeadline(sets: SetVals[], previous: SetVals[] | null): ExerciseHeadline {
  if (!previous?.length) return { kind: 'first' };
  const top = (xs: SetVals[]) => Math.max(0, ...xs.map((s) => s.weightGrams ?? 0));
  const sum = (xs: SetVals[], k: 'reps' | 'durationSec') => xs.reduce((n, s) => n + (s[k] ?? 0), 0);
  const kg = top(sets) - top(previous);
  if (kg && top(sets) > 0 && top(previous) > 0) return { kind: 'kg', delta: kg };
  if (sets.some((s) => s.durationSec != null) || previous.some((s) => s.durationSec != null)) {
    const d = sum(sets, 'durationSec') - sum(previous, 'durationSec');
    return d ? { kind: 'sec', delta: d } : { kind: 'same' };
  }
  const r = sum(sets, 'reps') - sum(previous, 'reps');
  return r ? { kind: 'reps', delta: r } : { kind: 'same' };
}

/** Exercícios à vista no resumo; os outros abrem com «Ver os N exercícios». */
export const EXERCISES_VISIBLE = 6;
