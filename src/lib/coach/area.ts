import 'server-only';
import { db } from '@/lib/db';
import { addDays, fromDbDate, toDbDate, todayInTz, type DateISO } from '@/lib/dates';
import { getConfig } from '@/lib/config/server';
import { unreadByLink } from './chat';
import { sortAndFilter, studentStats, type StudentFilter, type StudentSort, type StudentStats } from './stats';
import { daysForWeek, type WeekPlanRow } from './week-plan';
import { coachProgramOf, rotation } from '@/lib/fitness/today';
import { weekStartOf } from '@/lib/weeks';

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
  plannedDays: number[]; // dias desta semana: os confirmados pelo aluno no fecho semanal, ou os habituais
  plannedConfirmed: boolean;
  basePlannedDays: number[]; // dias habituais do vínculo
  weekPlans: WeekPlanRow[];
  stats: StudentStats;
  remindedToday: boolean;
  muted: boolean;
  unread: number; // mensagens do aluno por ler
  weekTrained: DateISO[]; // R58: dias desta semana (domingo a hoje) com treino, para os sete pontos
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
  const [sessions, reminders, unread, plans] = await Promise.all([
    db.fitnessSession.findMany({ where: { userId: { in: ids }, endedAt: { not: null }, date: { gte: from } }, select: { userId: true, date: true } }),
    db.coachReminder.findMany({ where: { studentId: { in: ids }, date: { gte: from } }, select: { studentId: true, date: true } }),
    unreadByLink(coachId, links.map((l) => l.id)),
    // Respostas do fecho semanal desta semana e da seguinte.
    db.coachWeekPlan.findMany({ where: { linkId: { in: links.map((l) => l.id) }, weekStart: { gte: toDbDate(weekStartOf(addDays(todayInTz('UTC', now), -1))) } }, select: { linkId: true, weekStart: true, days: true, answeredAt: true } }),
  ]);
  const daysOf = new Map<string, DateISO[]>();
  for (const s of sessions) daysOf.set(s.userId, [...(daysOf.get(s.userId) ?? []), fromDbDate(s.date)]);
  const rows: StudentRow[] = links.map((l) => {
    const today = todayInTz(l.student.timezone, now);
    const weekPlans = plans.filter((p) => p.linkId === l.id).map((p) => ({ weekStart: fromDbDate(p.weekStart), days: p.days, answeredAt: p.answeredAt }));
    const week = daysForWeek(today, l.plannedDays, weekPlans);
    return {
      linkId: l.id,
      studentId: l.studentId,
      name: l.student.socialProfile?.displayName || l.student.name || '—',
      avatarUrl: l.student.socialProfile?.avatarUrl ?? null,
      today,
      plannedDays: week.days,
      plannedConfirmed: week.confirmed,
      basePlannedDays: l.plannedDays,
      weekPlans,
      stats: studentStats({
        days: daysOf.get(l.studentId) ?? [],
        today,
        since: l.acceptedAt ? todayInTz(l.student.timezone, l.acceptedAt) : today,
        plannedDays: week.days,
        ...alerts,
      }),
      remindedToday: reminders.some((r) => r.studentId === l.studentId && fromDbDate(r.date) === today),
      muted: l.student.fitnessPrefs?.muteCoachReminders ?? false,
      unread: unread.get(l.id) ?? 0,
      weekTrained: [...new Set((daysOf.get(l.studentId) ?? []).filter((d) => d >= weekStartOf(today) && d <= today))],
    };
  });
  return sortAndFilter(rows, opts.sort ?? 'alerts', opts.filter ?? 'all');
}

export interface UpcomingWorkout {
  date: DateISO;
  studentId: string;
  name: string;
  avatarUrl: string | null;
  confirmed: boolean;
  workout: string | null; // treino seguinte do programa do coach (em rotação), se houver
  /** Hoje, planeado e ainda por fazer (só com `withToday`). */
  today?: boolean;
}

/**
 * Próximos treinos dos alunos (de amanhã até 7 dias): os dias planeados (confirmados no fecho semanal ou os
 * habituais) e, em cada um, o treino seguinte do último programa enviado pelo coach, pela ordem, depois do último feito.
 * A escolha do programa e a rotação são as do Hoje do aluno (`src/lib/fitness/today.ts`): os dois veem o mesmo treino.
 */
export async function upcomingWorkouts(rows: StudentRow[], days = 7, withToday = false): Promise<UpcomingWorkout[]> {
  if (!rows.length) return [];
  const programs = await db.fitnessProgram.findMany({
    where: { coachLinkId: { in: rows.map((r) => r.linkId) }, coachDraft: false, archivedAt: null, library: false },
    select: { id: true, coachLinkId: true, sentAt: true, createdAt: true, workouts: { where: { archivedAt: null }, orderBy: { order: 'asc' }, select: { id: true, name: true } } },
  });
  const latest = new Map<string, { id: string; name: string }[]>();
  for (const r of rows) {
    const p = coachProgramOf(programs, r.linkId);
    if (p) latest.set(r.linkId, p.workouts);
  }
  const workoutIds = [...latest.values()].flat().map((w) => w.id);
  const last = workoutIds.length
    ? await db.fitnessSession.findMany({
        where: { userId: { in: rows.map((r) => r.studentId) }, workoutId: { in: workoutIds }, endedAt: { not: null } },
        orderBy: { startedAt: 'desc' },
        distinct: ['userId'],
        select: { userId: true, workoutId: true },
      })
    : [];
  const out: UpcomingWorkout[] = [];
  for (const r of rows) {
    const workouts = latest.get(r.linkId) ?? [];
    const names = new Map(workouts.map((w) => [w.id, w.name]));
    // Treino planeado hoje e ainda por fazer: o seguinte da rotação é o de hoje, os próximos dias vêm depois.
    const rot = rotation({
      today: r.today,
      order: workouts.map((w) => w.id),
      lastWorkoutId: last.find((s) => s.userId === r.studentId)?.workoutId ?? null,
      plannedDays: r.basePlannedDays,
      weekPlans: r.weekPlans,
      trainedToday: r.stats.trainedToday,
      days,
    });
    if (withToday && rot.plannedToday && !r.stats.trainedToday) out.push({ date: r.today, confirmed: false, today: true, studentId: r.studentId, name: r.name, avatarUrl: r.avatarUrl, workout: names.get(rot.today ?? '') ?? null });
    rot.upcoming.forEach((u) => out.push({ date: u.date, confirmed: u.confirmed, studentId: r.studentId, name: r.name, avatarUrl: r.avatarUrl, workout: names.get(u.workoutId ?? '') ?? null }));
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
}
