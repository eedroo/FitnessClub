import { addDays, compareDates, type DateISO } from '@/lib/dates';
import type { ActivityType } from './types';

/**
 * R78 — «Feitas há pouco» (puro): até três tipos das últimas atividades, sem repetir, cada um com a última vez
 * (dia e duração). As linhas vêm da mais recente para a mais antiga.
 */
export interface RecentActivity {
  type: ActivityType;
  date: DateISO;
  durationSec: number;
}

export function recentTypes<T extends RecentActivity>(rows: T[], max = 3): T[] {
  const seen = new Set<ActivityType>();
  const out: T[] = [];
  for (const r of rows) {
    if (seen.has(r.type)) continue;
    seen.add(r.type);
    out.push(r);
    if (out.length === max) break;
  }
  return out;
}

/** Como dizer o dia: hoje, ontem, o dia da semana (últimos 7 dias) ou a data curta. */
export function recentDayKind(date: DateISO, today: DateISO): 'today' | 'yesterday' | 'weekday' | 'date' {
  if (date === today) return 'today';
  if (date === addDays(today, -1)) return 'yesterday';
  if (compareDates(date, addDays(today, -6)) >= 0 && compareDates(date, today) < 0) return 'weekday';
  return 'date';
}
