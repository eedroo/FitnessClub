import { DateTime } from 'luxon';
import { addDays, compareDates, formatDayMonth, formatTimeInTz, formatWeekdayLong, todayInTz, type DateISO } from '@/lib/dates';
import type { AppLocale } from '@/i18n/locales';
import { foldName } from './programs-home';

/** R65: Mensagens do coach em dois separadores; `/coach/tickets` passa a ser o separador Dúvidas. */
export const INBOX_TABS = ['conversations', 'questions'] as const;
export type InboxTab = (typeof INBOX_TABS)[number];
export function inboxTab(v: string | undefined): InboxTab {
  return (INBOX_TABS as readonly string[]).includes(v ?? '') ? (v as InboxTab) : 'conversations';
}

export const QUESTION_FILTERS = ['open', 'answered', 'resolved'] as const;
export type QuestionFilter = (typeof QUESTION_FILTERS)[number];
export function questionFilter(v: string | undefined): QuestionFilter {
  return (QUESTION_FILTERS as readonly string[]).includes(v ?? '') ? (v as QuestionFilter) : 'open';
}

/** Conversas: por ler primeiro, depois as mais recentes; quem ainda não tem mensagens vai para o fim (por nome). */
export function sortConversations<T extends { unread: number; lastAt: Date | null; name: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    if (!a.lastAt !== !b.lastAt) return a.lastAt ? -1 : 1;
    if (!a.lastAt || !b.lastAt) return foldName(a.name).localeCompare(foldName(b.name));
    if (!!a.unread !== !!b.unread) return a.unread ? -1 : 1;
    return b.lastAt.getTime() - a.lastAt.getTime();
  });
}

/** Procura sem acentos nem maiúsculas. */
export function matchesName(name: string, q: string): boolean {
  const f = foldName(q);
  return !f || foldName(name).includes(f);
}

/** Dúvidas abertas: a mais antiga primeiro; as outras, a mais recente primeiro. */
export function sortQuestions<T extends { createdAt: Date; updatedAt: Date }>(rows: T[], filter: QuestionFilter): T[] {
  return [...rows].sort((a, b) => (filter === 'open' ? a.createdAt.getTime() - b.createdAt.getTime() : b.updatedAt.getTime() - a.updatedAt.getTime()));
}

export type WhenKind = { kind: 'time'; time: string } | { kind: 'yesterday' } | { kind: 'weekday'; day: string } | { kind: 'date'; date: string };

/** Dia local (fuso de quem vê) de um instante. */
export function localDay(at: Date | string, tz: string): DateISO {
  const iso = typeof at === 'string' ? at : at.toISOString();
  return DateTime.fromISO(iso, { zone: 'utc' }).setZone(tz).toISODate() as DateISO;
}

/** Hora de uma conversa na lista: hora se hoje, «ontem», dia da semana até 6 dias, depois a data. */
export function messageWhen(at: Date | string, tz: string, locale: AppLocale, now: Date = new Date()): WhenKind {
  const day = localDay(at, tz);
  const today = todayInTz(tz, now);
  const iso = typeof at === 'string' ? at : at.toISOString();
  if (day === today) return { kind: 'time', time: formatTimeInTz(iso, tz) };
  if (day === addDays(today, -1)) return { kind: 'yesterday' };
  if (compareDates(day, addDays(today, -6)) >= 0 && compareDates(day, today) < 0) return { kind: 'weekday', day: formatWeekdayLong(day, locale) };
  return { kind: 'date', date: formatDayMonth(day, locale) };
}

/** Estado nas minhas mensagens: «Lida» só na última que a outra pessoa já viu; «Enviada» na última se ainda não foi lida. */
export function receiptFor(messages: { id: string; mine: boolean; read: boolean }[]): Map<string, 'read' | 'sent'> {
  const out = new Map<string, 'read' | 'sent'>();
  const mine = messages.filter((m) => m.mine);
  const lastRead = [...mine].reverse().find((m) => m.read);
  if (lastRead) out.set(lastRead.id, 'read');
  const last = mine[mine.length - 1];
  if (last && !last.read) out.set(last.id, 'sent');
  return out;
}

/** Separadores de dia: índices das mensagens que começam um dia novo (no fuso de quem vê). */
export function dayStarts(messages: { createdAt: string }[], tz: string): Map<number, DateISO> {
  const out = new Map<number, DateISO>();
  let prev: DateISO | null = null;
  messages.forEach((m, i) => {
    const d = localDay(m.createdAt, tz);
    if (d !== prev) out.set(i, d);
    prev = d;
  });
  return out;
}
