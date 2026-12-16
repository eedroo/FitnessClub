import { addDays, type DateISO } from '@/lib/dates';
import { weekStartOf, weekdayIndex } from '@/lib/weeks';

/**
 * Plano da semana do aluno (puro, testado). O coach pergunta no fecho da semana «que dias vais treinar?»; a resposta
 * vale só para essa semana. Sem resposta, valem os dias habituais do vínculo (`CoachLink.plannedDays`).
 */
export interface WeekPlanRow {
  weekStart: DateISO;
  days: number[];
  answeredAt: Date | null;
}

export interface PlannedWeek {
  days: number[];
  /** O aluno confirmou estes dias para esta semana. */
  confirmed: boolean;
}

export function daysForWeek(date: DateISO, plannedDays: number[], plans: WeekPlanRow[]): PlannedWeek {
  const start = weekStartOf(date);
  const plan = plans.find((p) => p.weekStart === start && p.answeredAt);
  return plan ? { days: plan.days, confirmed: true } : { days: plannedDays, confirmed: false };
}

export function plannedOn(date: DateISO, plannedDays: number[], plans: WeekPlanRow[]): PlannedWeek & { planned: boolean } {
  const week = daysForWeek(date, plannedDays, plans);
  return { ...week, planned: week.days.includes(weekdayIndex(date)) };
}

/** Dias com treino planeado nos próximos `n` dias (de amanhã em diante). */
export function upcomingDays(today: DateISO, plannedDays: number[], plans: WeekPlanRow[], n = 7): { date: DateISO; confirmed: boolean }[] {
  const out: { date: DateISO; confirmed: boolean }[] = [];
  for (let i = 1; i <= n; i++) {
    const date = addDays(today, i);
    const p = plannedOn(date, plannedDays, plans);
    if (p.planned) out.push({ date, confirmed: p.confirmed });
  }
  return out;
}

/**
 * Os `count` treinos seguintes de um programa em rotação: depois do último feito vem o seguinte pela ordem (e volta
 * ao primeiro). Sem treino feito do programa, começa no primeiro.
 */
export function nextWorkouts(order: string[], lastWorkoutId: string | null, count: number): string[] {
  if (!order.length) return [];
  const i = lastWorkoutId ? order.indexOf(lastWorkoutId) : -1;
  return Array.from({ length: count }, (_, k) => order[(i + 1 + k) % order.length]!);
}

/** Valida os dias escolhidos: 0–6, sem repetir, por ordem. */
export function cleanDays(days: number[]): number[] {
  return [...new Set(days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b);
}
