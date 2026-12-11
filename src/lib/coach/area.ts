import 'server-only';
import { db } from '@/lib/db';
import { addDays, fromDbDate, toDbDate, todayInTz, type DateISO } from '@/lib/dates';
import { getConfig } from '@/lib/config/server';
import { unreadByLink } from './chat';
import { sortAndFilter, studentStats, type StudentFilter, type StudentSort, type StudentStats } from './stats';

/**
 * Dados da área do coach (Hoje e Alunos). Uma consulta às sessões das últimas 6 semanas dos alunos ativos
 * (as vagas limitam o número de alunos), sem polling: a página só se atualiza enquanto está aberta.
 */
export interface StudentRow {
  linkId: string;
  studentId: string;
  name: string;
  avatarUrl: string | null;
  today: DateISO; // no fuso do aluno
  plannedDays: number[];
  stats: StudentStats;
  remindedToday: boolean;
  muted: boolean;
  unread: number; // mensagens do aluno por ler
}

const LOOKBACK_DAYS = 42;

export async function coachAlertSettings(coachId: string): Promise<{ alertDays: number; dropPct: number }> {
  const [cfg, profile] = await Promise.all([getConfig(), db.coachProfile.findUnique({ where: { userId: coachId }, select: { alertDays: true, alertDropPct: true } })]);
  return { alertDays: profile?.alertDays ?? cfg.coach.alertDaysWithoutTraining, dropPct: profile?.alertDropPct ?? cfg.coach.alertDropPct };
}

export async function coachStudents(coachId: string, opts: { sort?: StudentSort; filter?: StudentFilter } = {}): Promise<StudentRow[]> {
  const links = await db.coachLink.findMany({
    where: { coachId, status: 'ACTIVE', consentAt: { not: null } },
    select: {
      id: true,
      studentId: true,
      acceptedAt: true,
      plannedDays: true,
      student: { select: { name: true, timezone: true, socialProfile: { select: { displayName: true, avatarUrl: true } }, fitnessPrefs: { select: { muteCoachReminders: true } } } },
    },
  });
  if (!links.length) return [];
  const alerts = await coachAlertSettings(coachId);
  const ids = links.map((l) => l.studentId);
  const now = new Date();
  const from = toDbDate(addDays(todayInTz('UTC', now), -LOOKBACK_DAYS - 1));
  const [sessions, reminders, unread] = await Promise.all([
    db.fitnessSession.findMany({ where: { userId: { in: ids }, endedAt: { not: null }, date: { gte: from } }, select: { userId: true, date: true } }),
    db.coachReminder.findMany({ where: { studentId: { in: ids }, date: { gte: from } }, select: { studentId: true, date: true } }),
    unreadByLink(coachId, links.map((l) => l.id)),
  ]);
  const daysOf = new Map<string, DateISO[]>();
  for (const s of sessions) daysOf.set(s.userId, [...(daysOf.get(s.userId) ?? []), fromDbDate(s.date)]);
  const rows: StudentRow[] = links.map((l) => {
    const today = todayInTz(l.student.timezone, now);
    return {
      linkId: l.id,
      studentId: l.studentId,
      name: l.student.socialProfile?.displayName || l.student.name || '—',
      avatarUrl: l.student.socialProfile?.avatarUrl ?? null,
      today,
      plannedDays: l.plannedDays,
      stats: studentStats({
        days: daysOf.get(l.studentId) ?? [],
        today,
        since: l.acceptedAt ? todayInTz(l.student.timezone, l.acceptedAt) : today,
        plannedDays: l.plannedDays,
        ...alerts,
      }),
      remindedToday: reminders.some((r) => r.studentId === l.studentId && fromDbDate(r.date) === today),
      muted: l.student.fitnessPrefs?.muteCoachReminders ?? false,
      unread: unread.get(l.id) ?? 0,
    };
  });
  return sortAndFilter(rows, opts.sort ?? 'alerts', opts.filter ?? 'all');
}
