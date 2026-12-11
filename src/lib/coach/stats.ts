import { addDays, toDbDate, type DateISO } from '@/lib/dates';
import { shiftWeek, weekStartOf, weekStreak, weekdayIndex } from '@/lib/weeks';

/** Indicadores de um aluno para a área do coach (puro, testado). */
export type StudentAlert = 'inactive' | 'drop';

export interface StudentStats {
  lastDate: DateISO | null;
  daysSince: number | null; // desde o último treino (ou desde que o vínculo começou, se nunca treinou)
  trainedToday: boolean;
  plannedToday: boolean;
  thisWeek: number;
  lastWeek: number;
  perWeek: number; // média das 4 semanas completas antes da atual
  streak: number; // semanas seguidas com treino
  alerts: StudentAlert[];
}

function daysBetween(a: DateISO, b: DateISO): number {
  return Math.round((toDbDate(b).getTime() - toDbDate(a).getTime()) / 86_400_000);
}

/** `days` = um dia por sessão terminada (pode repetir). `since` = dia em que o vínculo começou. */
export function studentStats(input: { days: DateISO[]; today: DateISO; since: DateISO; plannedDays: number[]; alertDays: number; dropPct: number }): StudentStats {
  const { today } = input;
  const days = input.days.filter((d) => d <= today);
  const lastDate = days.length ? days.reduce((a, b) => (a > b ? a : b)) : null;
  const ref = lastDate ?? input.since;
  const daysSince = ref <= today ? daysBetween(ref, today) : 0;
  const week = weekStartOf(today);
  const count = (from: DateISO, to: DateISO) => days.filter((d) => d >= from && d <= to).length;
  const thisWeek = count(week, today);
  const lastWeekStart = shiftWeek(week, 1);
  const lastWeek = count(lastWeekStart, addDays(week, -1));
  const perWeek = Math.round((count(shiftWeek(week, 4), addDays(week, -1)) / 4) * 10) / 10;
  const alerts: StudentAlert[] = [];
  if (daysSince >= input.alertDays) alerts.push('inactive');
  if (perWeek >= 1 && lastWeek < perWeek * (1 - input.dropPct / 100)) alerts.push('drop');
  return {
    lastDate,
    daysSince: lastDate || input.since <= today ? daysSince : null,
    trainedToday: lastDate === today,
    plannedToday: input.plannedDays.includes(weekdayIndex(today)),
    thisWeek,
    lastWeek,
    perWeek,
    streak: weekStreak(days, today),
    alerts,
  };
}

export type StudentSort = 'name' | 'last' | 'streak' | 'alerts';
export type StudentFilter = 'all' | 'alerts' | 'today';
export const STUDENT_SORTS: StudentSort[] = ['alerts', 'last', 'streak', 'name'];
export const STUDENT_FILTERS: StudentFilter[] = ['all', 'alerts', 'today'];

export function sortAndFilter<T extends { name: string; stats: StudentStats }>(rows: T[], sort: StudentSort, filter: StudentFilter): T[] {
  const kept = rows.filter((r) => (filter === 'alerts' ? r.stats.alerts.length > 0 : filter === 'today' ? r.stats.plannedToday : true));
  const byName = (a: T, b: T) => a.name.localeCompare(b.name);
  const cmp: Record<StudentSort, (a: T, b: T) => number> = {
    name: byName,
    last: (a, b) => (b.stats.lastDate ?? '').localeCompare(a.stats.lastDate ?? '') || byName(a, b),
    streak: (a, b) => b.stats.streak - a.stats.streak || byName(a, b),
    alerts: (a, b) => b.stats.alerts.length - a.stats.alerts.length || (b.stats.daysSince ?? 0) - (a.stats.daysSince ?? 0) || byName(a, b),
  };
  return [...kept].sort(cmp[sort]);
}
