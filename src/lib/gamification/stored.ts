import { fromDbDate, type DateISO } from '@/lib/dates';

/** Ao fim disto o guardado recalcula-se mesmo sem mudanças (rede de segurança para alguma escrita esquecida). */
export const GAME_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** O nível/XP guardado ainda vale? Não, se algo mudou (`dirty`), se a semana virou ou se tem mais de 24 h. Puro. */
export function gameFresh(row: { dirty: boolean; weekStart: Date; computedAt: Date }, currentWeekStart: DateISO, now: Date): boolean {
  return !row.dirty && fromDbDate(row.weekStart) === currentWeekStart && now.getTime() - row.computedAt.getTime() < GAME_MAX_AGE_MS;
}
