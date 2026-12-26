import { weekDays, weekStartOf } from '@/lib/weeks';
import { formatDayMonth, type DateISO } from '@/lib/dates';
import type { AppLocale } from '@/i18n/locales';
import type { StudentStats } from './stats';

/** R58 — Ficha do aluno em quatro partes e a semana em sete pontos (lógica pura). */

export const FILE_PARTS = ['summary', 'workouts', 'body', 'records'] as const;
export type FilePart = (typeof FILE_PARTS)[number];

/** Endereços antigos (`?tab=overview|workouts|volume|body|strength`, por exemplo nas notificações) vão à parte certa. */
const LEGACY: Record<string, FilePart> = { overview: 'summary', workouts: 'workouts', volume: 'workouts', body: 'body', strength: 'body' };

export function filePart(tab: string | undefined): FilePart {
  if (!tab) return 'summary';
  if ((FILE_PARTS as readonly string[]).includes(tab)) return tab as FilePart;
  return LEGACY[tab] ?? 'summary';
}

/** Ponto de cada dia da semana (domingo a sábado): treinou, planeado (por fazer ou em falta), hoje sem plano, ou descanso. */
export type WeekDot = 'done' | 'planned' | 'rest';

export function weekDots(today: DateISO, plannedDays: number[], trained: Iterable<DateISO>): { date: DateISO; state: WeekDot; today: boolean }[] {
  const done = new Set(trained);
  return weekDays(weekStartOf(today)).map((date, i) => ({
    date,
    today: date === today,
    state: done.has(date) ? 'done' : plannedDays.includes(i) ? 'planned' : 'rest',
  }));
}

/** Linha do último treino (lista de Alunos e topo da ficha): chave de mensagem e parâmetros. */
export function lastLine(s: StudentStats, locale: AppLocale): { key: 'trainedTodayStreak' | 'trainedToday' | 'trainsToday' | 'never' | 'lastYesterday' | 'last'; params: Record<string, string | number> } {
  if (s.trainedToday) return s.streak > 1 ? { key: 'trainedTodayStreak', params: { n: s.streak } } : { key: 'trainedToday', params: {} };
  if (s.plannedToday) return { key: 'trainsToday', params: {} };
  if (!s.lastDate) return { key: 'never', params: {} };
  if (s.daysSince === 1) return { key: 'lastYesterday', params: {} };
  return { key: 'last', params: { date: formatDayMonth(s.lastDate, locale) } };
}
