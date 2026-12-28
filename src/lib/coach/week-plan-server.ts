import 'server-only';
import { db } from '@/lib/db';
import { addDays, fromDbDate, toDbDate, todayInTz, type DateISO } from '@/lib/dates';
import { planningWeekStart, shiftWeek, weekStartOf } from '@/lib/weeks';
import { displayName, notifyCoach } from './notify';

/**
 * Fecho semanal: o coach pergunta «que dias vais treinar?» para a semana seguinte (no fuso do aluno), ou para a semana
 * em curso (`current`, R34: o aluno que chegou a meio da semana planeia os dias que faltam). Um pedido por
 * vínculo e semana; se o aluno já respondeu, não se pergunta outra vez.
 */
export type AskResult = 'asked' | 'answered' | 'no_link';

/** R60: `auto` (sem escolha) pergunta pela semana em curso ao domingo e à segunda; `next` é sempre a seguinte. */
export async function askWeekPlan(coachId: string, studentId: string, which: 'next' | 'current' | 'auto' = 'auto'): Promise<AskResult> {
  const link = await db.coachLink.findFirst({
    where: { coachId, studentId, status: 'ACTIVE', consentAt: { not: null } },
    select: { id: true, plannedDays: true, student: { select: { timezone: true } } },
  });
  if (!link) return 'no_link';
  const today = todayInTz(link.student.timezone);
  const weekStart = which === 'current' ? weekStartOf(today) : which === 'next' ? shiftWeek(weekStartOf(today), -1) : planningWeekStart(today);
  const key = { linkId_weekStart: { linkId: link.id, weekStart: toDbDate(weekStart) } };
  const existing = await db.coachWeekPlan.findUnique({ where: key, select: { answeredAt: true } });
  if (existing?.answeredAt) return 'answered';
  // Sugestão inicial: os dias habituais (o aluno muda o que quiser).
  await db.coachWeekPlan.upsert({ where: key, create: { linkId: link.id, weekStart: toDbDate(weekStart), days: link.plannedDays }, update: { askedAt: new Date() } });
  await notifyCoach(studentId, weekStart === weekStartOf(today) ? 'weekPlanAskedNow' : 'weekPlanAsked', '/coach-plan', { coach: await displayName(coachId) }, 'coach-week-plan');
  return 'asked';
}

/** Pedido por responder do aluno (o mais antigo ainda a tempo: a semana em curso antes da seguinte; só com o vínculo ativo). */
export async function pendingWeekPlan(studentId: string): Promise<{ id: string; weekStart: DateISO; days: number[]; today: DateISO } | null> {
  const list = await pendingWeekPlans(studentId);
  return list[0] ?? null;
}

/** Todos os pedidos por responder ainda a tempo (no máximo a semana em curso e a seguinte). */
export async function pendingWeekPlans(studentId: string): Promise<{ id: string; weekStart: DateISO; days: number[]; today: DateISO }[]> {
  const rows = await db.coachWeekPlan.findMany({
    where: { answeredAt: null, link: { studentId, status: 'ACTIVE', consentAt: { not: null } } },
    orderBy: { weekStart: 'asc' },
    select: { id: true, weekStart: true, days: true, link: { select: { student: { select: { timezone: true } } } } },
  });
  return rows
    .map((p) => ({ id: p.id, weekStart: fromDbDate(p.weekStart), days: p.days, today: todayInTz(p.link.student.timezone) }))
    // Uma semana que já acabou (o sábado ficou para trás) deixa de se perguntar.
    .filter((p) => addDays(p.weekStart, 6) >= p.today);
}
