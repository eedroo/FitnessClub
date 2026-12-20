import 'server-only';
import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { addDays, fromDbDate, toDbDate, todayInTz, type DateISO } from '@/lib/dates';
import { lastFinishedWeekStart, weekStartOf } from '@/lib/weeks';
import { dbToAppLocale } from '@/i18n/locales';
import { exerciseName } from '@/lib/fitness/library';
import { callValidated, dispatchAi, usage } from '@/lib/ai/server';
import { coachStudents } from './area';
import { coachAiAvailable } from './ai';
import { canCoachRead } from './permissions';
import { notifyCoach } from './notify';
import {
  MONTHLY_RESPONSE_SCHEMA,
  MONTHLY_SYSTEM,
  STUDENT_WEEK_SYSTEM,
  checkStudentWeek,
  fakeStudentWeek,
  studentWeekPrompt,
  type StudentWeekFacts,
  WEEKLY_RESPONSE_SCHEMA,
  WEEKLY_SYSTEM,
  checkMonthly,
  checkWeekly,
  fakeMonthly,
  fakeWeekly,
  monthlyPrompt,
  studentFacts,
  weeklyPrompt,
  type MonthFacts,
} from './assistant';

/**
 * IA assistente do coach (servidor): resumo semanal (ao domingo) com retrospetivas por aluno para aprovar,
 * e relatórios semanal e mensal por aluno. Conta na quota mensal do coach (as retrospetivas vêm da mesma chamada do resumo).
 */

async function coachLocale(coachId: string) {
  const u = await db.user.findUnique({ where: { id: coachId }, select: { locale: true, timezone: true } });
  return { locale: dbToAppLocale(u?.locale ?? 'PT_PT'), tz: u?.timezone ?? 'UTC' };
}

export type AssistantRequestResult = 'queued' | 'exists' | 'quota' | 'unavailable' | 'no_students';

/** Pede o resumo da semana que acabou (uma vez por semana; repetir só se o anterior falhou). */
export async function requestCoachWeekly(coachId: string): Promise<AssistantRequestResult> {
  if (!coachAiAvailable()) return 'unavailable';
  const { tz } = await coachLocale(coachId);
  const weekStart = lastFinishedWeekStart(todayInTz(tz));
  const active = await db.coachLink.count({ where: { coachId, status: 'ACTIVE', consentAt: { not: null } } });
  if (!active) return 'no_students';
  const existing = await db.aiRequest.findUnique({ where: { userId_kind_weekStart: { userId: coachId, kind: 'COACH_WEEKLY', weekStart: toDbDate(weekStart) } }, select: { id: true, status: true } });
  if (existing && existing.status !== 'FAILED') return 'exists';
  const row = existing
    ? await db.aiRequest.update({ where: { id: existing.id }, data: { status: 'PENDING', error: null, finishedAt: null }, select: { id: true } })
    : await db.aiRequest.create({ data: { userId: coachId, coachId, kind: 'COACH_WEEKLY', weekStart: toDbDate(weekStart) }, select: { id: true } });
  await dispatchAi({ name: 'ai/coach-weekly.requested', data: { requestId: row.id } }, () => runCoachWeekly(row.id), row.id);
  return 'queued';
}

export async function runCoachWeekly(requestId: string): Promise<'done' | 'failed' | 'skipped'> {
  const req = await db.aiRequest.findUnique({ where: { id: requestId }, select: { coachId: true, status: true, kind: true, weekStart: true } });
  if (!req || req.kind !== 'COACH_WEEKLY' || req.status !== 'PENDING' || !req.coachId || !req.weekStart) return 'skipped';
  const coachId = req.coachId;
  const weekStart = fromDbDate(req.weekStart);
  const weekEnd = addDays(weekStart, 6);
  const fail = async (error: string, extra: Prisma.AiRequestUpdateInput = {}) => {
    await db.aiRequest.update({ where: { id: requestId }, data: { status: 'FAILED', error: error.slice(0, 500), finishedAt: new Date(), ...extra } });
    return 'failed' as const;
  };
  const rows = (await coachStudents(coachId, { sort: 'name' })).slice(0, 50);
  if (!rows.length) return fail('sem alunos ativos');
  const ids = rows.map((r) => r.studentId);
  const [prs, questions] = await Promise.all([
    db.sessionSet.findMany({
      where: { userId: { in: ids }, NOT: { prKinds: { isEmpty: true } }, session: { date: { gte: toDbDate(weekStart), lte: toDbDate(weekEnd) } } },
      select: { userId: true },
    }),
    db.coachTicket.groupBy({ by: ['studentId'], where: { studentId: { in: ids }, status: 'OPEN', link: { coachId } }, _count: { _all: true } }),
  ]);
  const alias = new Map(rows.map((r, i) => [`A${i + 1}`, r.studentId]));
  const facts = rows.map((r, i) =>
    studentFacts(`A${i + 1}`, r.stats, {
      prs: prs.filter((p) => p.userId === r.studentId).length,
      plannedDays: r.plannedDays.length,
      openQuestions: questions.find((q) => q.studentId === r.studentId)?._count._all ?? 0,
    }),
  );
  const { locale } = await coachLocale(coachId);
  const res = await callValidated(
    { system: WEEKLY_SYSTEM, prompt: weeklyPrompt(facts, locale), schema: WEEKLY_RESPONSE_SCHEMA as unknown as Record<string, unknown>, temperature: 0.6, fake: () => fakeWeekly(facts, locale) },
    (raw) => checkWeekly(raw, [...alias.keys()]),
  );
  if (!res.ok) return fail(res.reason, usage(res));
  const result = {
    summary: res.value.summary,
    highlights: res.value.highlights.map((h) => ({ studentId: alias.get(h.student)!, note: h.note })),
  };
  await db.aiRequest.update({ where: { id: requestId }, data: { status: 'DONE', result: result as Prisma.InputJsonValue, facts: { students: facts.length } as Prisma.InputJsonValue, finishedAt: new Date(), ...usage(res) } });
  // Uma retrospetiva por aluno, à espera de aprovação (o aluno não vê nada até o coach aprovar).
  for (const r of res.value.retros) {
    const studentId = alias.get(r.student)!;
    const key = { userId_kind_weekStart: { userId: studentId, kind: 'COACH_RETRO' as const, weekStart: toDbDate(weekStart) } };
    const prev = await db.aiRequest.findUnique({ where: key, select: { approvedAt: true } });
    if (prev?.approvedAt) continue;
    const data = { coachId, status: 'DONE' as const, result: { message: r.message } as Prisma.InputJsonValue, finishedAt: new Date(), approvedAt: null, error: null };
    await db.aiRequest.upsert({ where: key, create: { userId: studentId, kind: 'COACH_RETRO', weekStart: toDbDate(weekStart), ...data }, update: data });
  }
  await notifyCoach(coachId, 'weeklyReady', '/coach/ai', { n: res.value.retros.length });
  return 'done';
}

/** Relatório do mês anterior (ou do mês `month` YYYY-MM) de um aluno, só para o coach. */
export async function requestCoachMonthly(coachId: string, studentId: string, month?: string): Promise<AssistantRequestResult> {
  if (!coachAiAvailable()) return 'unavailable';
  const link = await db.coachLink.findFirst({ where: { coachId, studentId, status: 'ACTIVE' }, select: { id: true, coachId: true, studentId: true, status: true, consentAt: true } });
  if (!canCoachRead(coachId, studentId, link)) return 'no_students';
  const { tz } = await coachLocale(coachId);
  const today = todayInTz(tz);
  const m = month ?? addDays(`${today.slice(0, 7)}-01`, -1).slice(0, 7);
  const start = toDbDate(`${m}-01`);
  const key = { userId_kind_weekStart: { userId: studentId, kind: 'COACH_MONTHLY' as const, weekStart: start } };
  const existing = await db.aiRequest.findUnique({ where: key, select: { id: true, status: true } });
  // Um por aluno e por mês: só se repete quando o anterior falhou (uma falha não gasta a vez do coach).
  if (existing && existing.status !== 'FAILED') return 'exists';
  const data = { coachId, status: 'PENDING' as const, error: null, finishedAt: null, facts: { linkId: link!.id } };
  const row = await db.aiRequest.upsert({ where: key, create: { userId: studentId, kind: 'COACH_MONTHLY', weekStart: start, ...data }, update: data, select: { id: true } });
  await dispatchAi({ name: 'ai/coach-monthly.requested', data: { requestId: row.id } }, () => runCoachMonthly(row.id), row.id);
  return 'queued';
}

export async function runCoachMonthly(requestId: string): Promise<'done' | 'failed' | 'skipped'> {
  const req = await db.aiRequest.findUnique({ where: { id: requestId }, select: { userId: true, coachId: true, status: true, kind: true, weekStart: true, facts: true } });
  if (!req || req.kind !== 'COACH_MONTHLY' || req.status !== 'PENDING' || !req.coachId || !req.weekStart) return 'skipped';
  const fail = async (error: string, extra: Prisma.AiRequestUpdateInput = {}) => {
    await db.aiRequest.update({ where: { id: requestId }, data: { status: 'FAILED', error: error.slice(0, 500), finishedAt: new Date(), ...extra } });
    return 'failed' as const;
  };
  const link = await db.coachLink.findFirst({ where: { coachId: req.coachId, studentId: req.userId, status: 'ACTIVE' }, select: { coachId: true, studentId: true, status: true, consentAt: true, plannedDays: true } });
  if (!canCoachRead(req.coachId, req.userId, link)) return fail('vínculo inativo');
  const from: DateISO = fromDbDate(req.weekStart);
  const next = `${addDays(from, 32).slice(0, 7)}-01`; // dia 1 do mês seguinte
  const prevStart = `${addDays(from, -1).slice(0, 7)}-01`;
  const { locale } = await coachLocale(req.coachId);
  const [sessions, prevSessions, prs, sets, questions] = await Promise.all([
    db.fitnessSession.findMany({ where: { userId: req.userId, endedAt: { not: null }, date: { gte: toDbDate(from), lt: toDbDate(next) } }, select: { date: true } }),
    db.fitnessSession.count({ where: { userId: req.userId, endedAt: { not: null }, date: { gte: toDbDate(prevStart), lt: toDbDate(from) } } }),
    db.sessionSet.count({ where: { userId: req.userId, NOT: { prKinds: { isEmpty: true } }, session: { date: { gte: toDbDate(from), lt: toDbDate(next) } } } }),
    db.sessionSet.groupBy({ by: ['exerciseId'], where: { userId: req.userId, session: { date: { gte: toDbDate(from), lt: toDbDate(next) } } }, _count: { _all: true }, orderBy: { _count: { exerciseId: 'desc' } }, take: 5 }),
    db.coachTicket.count({ where: { studentId: req.userId, createdAt: { gte: toDbDate(from), lt: toDbDate(next) } } }),
  ]);
  const names = await db.exercise.findMany({ where: { id: { in: sets.map((s) => s.exerciseId) } }, select: { id: true, names: true } });
  const facts: MonthFacts = {
    month: from.slice(0, 7),
    sessions: sessions.length,
    prevMonthSessions: prevSessions,
    weeksWithTraining: new Set(sessions.map((s) => weekStartOf(fromDbDate(s.date)))).size,
    prs,
    topExercises: sets.map((s) => exerciseName((names.find((n) => n.id === s.exerciseId)?.names ?? {}) as Record<string, string>, locale)).filter(Boolean),
    questions,
    plannedDaysPerWeek: link!.plannedDays.length,
  };
  const res = await callValidated(
    { system: MONTHLY_SYSTEM, prompt: monthlyPrompt(facts, locale), schema: MONTHLY_RESPONSE_SCHEMA as unknown as Record<string, unknown>, temperature: 0.5, fake: () => fakeMonthly(facts, locale) },
    checkMonthly,
  );
  if (!res.ok) return fail(res.reason, usage(res));
  await db.aiRequest.update({ where: { id: requestId }, data: { status: 'DONE', result: res.value as Prisma.InputJsonValue, facts: facts as unknown as Prisma.InputJsonValue, finishedAt: new Date(), ...usage(res) } });
  return 'done';
}

/** Relatório da semana que acabou (domingo a sábado, no fuso do coach) de um aluno, só para o coach. */
export async function requestCoachStudentWeekly(coachId: string, studentId: string): Promise<AssistantRequestResult> {
  if (!coachAiAvailable()) return 'unavailable';
  const link = await db.coachLink.findFirst({ where: { coachId, studentId, status: 'ACTIVE' }, select: { id: true, coachId: true, studentId: true, status: true, consentAt: true } });
  if (!canCoachRead(coachId, studentId, link)) return 'no_students';
  const { tz } = await coachLocale(coachId);
  const start = toDbDate(lastFinishedWeekStart(todayInTz(tz)));
  const key = { userId_kind_weekStart: { userId: studentId, kind: 'COACH_STUDENT_WEEKLY' as const, weekStart: start } };
  const existing = await db.aiRequest.findUnique({ where: key, select: { id: true, status: true } });
  // Um por aluno e por semana: só se repete quando o anterior falhou.
  if (existing && existing.status !== 'FAILED') return 'exists';
  const data = { coachId, status: 'PENDING' as const, error: null, finishedAt: null, facts: { linkId: link!.id } };
  const row = await db.aiRequest.upsert({ where: key, create: { userId: studentId, kind: 'COACH_STUDENT_WEEKLY', weekStart: start, ...data }, update: data, select: { id: true } });
  await dispatchAi({ name: 'ai/coach-student-weekly.requested', data: { requestId: row.id } }, () => runCoachStudentWeekly(row.id), row.id);
  return 'queued';
}

export async function runCoachStudentWeekly(requestId: string): Promise<'done' | 'failed' | 'skipped'> {
  const req = await db.aiRequest.findUnique({ where: { id: requestId }, select: { userId: true, coachId: true, status: true, kind: true, weekStart: true } });
  if (!req || req.kind !== 'COACH_STUDENT_WEEKLY' || req.status !== 'PENDING' || !req.coachId || !req.weekStart) return 'skipped';
  const fail = async (error: string, extra: Prisma.AiRequestUpdateInput = {}) => {
    await db.aiRequest.update({ where: { id: requestId }, data: { status: 'FAILED', error: error.slice(0, 500), finishedAt: new Date(), ...extra } });
    return 'failed' as const;
  };
  const link = await db.coachLink.findFirst({ where: { coachId: req.coachId, studentId: req.userId, status: 'ACTIVE' }, select: { coachId: true, studentId: true, status: true, consentAt: true, plannedDays: true } });
  if (!canCoachRead(req.coachId, req.userId, link)) return fail('vínculo inativo');
  const from: DateISO = fromDbDate(req.weekStart);
  const next = addDays(from, 7);
  const prev4 = addDays(from, -28);
  const { locale } = await coachLocale(req.coachId);
  const inWeek = { gte: toDbDate(from), lt: toDbDate(next) };
  const [sessions, before, prs, setCount, sets, questions] = await Promise.all([
    db.fitnessSession.count({ where: { userId: req.userId, endedAt: { not: null }, date: inWeek } }),
    db.fitnessSession.findMany({ where: { userId: req.userId, endedAt: { not: null }, date: { gte: toDbDate(prev4), lt: toDbDate(from) } }, select: { date: true } }),
    db.sessionSet.count({ where: { userId: req.userId, NOT: { prKinds: { isEmpty: true } }, session: { date: inWeek } } }),
    db.sessionSet.count({ where: { userId: req.userId, session: { date: inWeek } } }),
    db.sessionSet.groupBy({ by: ['exerciseId'], where: { userId: req.userId, session: { date: inWeek } }, _count: { _all: true }, orderBy: { _count: { exerciseId: 'desc' } }, take: 5 }),
    db.coachTicket.count({ where: { studentId: req.userId, createdAt: { gte: toDbDate(from), lt: toDbDate(next) } } }),
  ]);
  const names = await db.exercise.findMany({ where: { id: { in: sets.map((x) => x.exerciseId) } }, select: { id: true, names: true } });
  const prevStart = addDays(from, -7);
  const facts: StudentWeekFacts = {
    weekStart: from,
    sessions,
    prevWeekSessions: before.filter((b) => fromDbDate(b.date) >= prevStart).length,
    avgPerWeekLast4: Math.round((before.length / 4) * 10) / 10,
    sets: setCount,
    prs,
    topExercises: sets.map((x) => exerciseName((names.find((n) => n.id === x.exerciseId)?.names ?? {}) as Record<string, string>, locale)).filter(Boolean),
    questions,
    plannedDaysPerWeek: link!.plannedDays.length,
  };
  const res = await callValidated(
    { system: STUDENT_WEEK_SYSTEM, prompt: studentWeekPrompt(facts, locale), schema: MONTHLY_RESPONSE_SCHEMA as unknown as Record<string, unknown>, temperature: 0.5, fake: () => fakeStudentWeek(facts, locale) },
    checkStudentWeek,
  );
  if (!res.ok) return fail(res.reason, usage(res));
  await db.aiRequest.update({ where: { id: requestId }, data: { status: 'DONE', result: res.value as Prisma.InputJsonValue, facts: facts as unknown as Prisma.InputJsonValue, finishedAt: new Date(), ...usage(res) } });
  return 'done';
}

/** Coaches com alunos ativos (para o cron de domingo e o do dia 1). */
export async function coachesWithStudents(): Promise<string[]> {
  const rows = await db.coachLink.findMany({ where: { status: 'ACTIVE', consentAt: { not: null }, coach: { coachProfile: { status: 'VERIFIED' } } }, distinct: ['coachId'], select: { coachId: true } });
  return rows.map((r) => r.coachId);
}

export async function activeLinksForMonthly(): Promise<{ coachId: string; studentId: string }[]> {
  return db.coachLink.findMany({ where: { status: 'ACTIVE', consentAt: { not: null }, coach: { coachProfile: { status: 'VERIFIED' } } }, select: { coachId: true, studentId: true } });
}
