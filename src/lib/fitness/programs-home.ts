import { addDays, type DateISO } from '@/lib/dates';
import type { TodayState } from './today';

/**
 * R50 — Treinos (`/programs`). Puro: o treino marcado «A seguir» é o mesmo do cartão do Hoje (`todayPlan`); com um
 * treino a meio, nenhum. Os programas dividem-se no atual (`pickProgram`) e nos outros.
 */
export function upNext(plan: { state: TodayState; workoutId: string | null }): string | null {
  return plan.state === 'in-progress' ? null : plan.workoutId;
}

export function splitPrograms<P extends { id: string }>(programs: P[], currentId: string | null): { current: P | null; others: P[] } {
  const current = currentId ? (programs.find((p) => p.id === currentId) ?? null) : null;
  return { current, others: programs.filter((p) => p.id !== current?.id) };
}

/** «hoje», «ontem» ou a data (o texto final é das mensagens). Nunca feito: null (sem data). */
export function lastDoneLabel(date: DateISO | null, today: DateISO): { kind: 'today' | 'yesterday' | 'date'; date: DateISO } | null {
  if (!date) return null;
  if (date === today) return { kind: 'today', date };
  if (date === addDays(today, -1)) return { kind: 'yesterday', date };
  return { kind: 'date', date };
}
