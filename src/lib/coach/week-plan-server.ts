import 'server-only';
import { db } from '@/lib/db';
import { addDays, fromDbDate, toDbDate, todayInTz, type DateISO } from '@/lib/dates';
import { upcomingWeekStart } from '@/lib/weeks';
import { displayName, notifyCoach } from './notify';

/**
 * Fecho semanal: o coach pergunta «que dias vais treinar?» para a semana seguinte (no fuso do aluno). Um pedido por
 * vínculo e semana; se o aluno já respondeu, não se pergunta outra vez.
 */
export type AskResult = 'asked' | 'answered' | 'no_link';

export async function askWeekPlan(coachId: string, studentId: string): Promise<AskResult> {
  const link = await db.coachLink.findFirst({
    where: { coachId, studentId, status: 'ACTIVE', consentAt: { not: null } },
    select: { id: true, plannedDays: true, student: { select: { timezone: true } } },
  });
  if (!link) return 'no_link';
  const weekStart = upcomingWeekStart(todayInTz(link.student.timezone));
  const key = { linkId_weekStart: { linkId: link.id, weekStart: toDbDate(weekStart) } };
  const existing = await db.coachWeekPlan.findUnique({ where: key, select: { answeredAt: true } });
  if (existing?.answeredAt) return 'answered';
  // Sugestão inicial: os dias habituais (o aluno muda o que quiser).
  await db.coachWeekPlan.upsert({ where: key, create: { linkId: link.id, weekStart: toDbDate(weekStart), days: link.plannedDays }, update: { askedAt: new Date() } });
  await notifyCoach(studentId, 'weekPlanAsked', '/coach-report', { coach: await displayName(coachId) }, 'coach-week-plan');
  return 'asked';
}

/** Pedido por responder do aluno (o mais recente, só com o vínculo ativo). */
export async function pendingWeekPlan(studentId: string): Promise<{ id: string; weekStart: DateISO; days: number[] } | null> {
  const p = await db.coachWeekPlan.findFirst({
    where: { answeredAt: null, link: { studentId, status: 'ACTIVE', consentAt: { not: null } } },
    orderBy: { weekStart: 'desc' },
    select: { id: true, weekStart: true, days: true, link: { select: { student: { select: { timezone: true } } } } },
  });
  if (!p) return null;
  const weekStart = fromDbDate(p.weekStart);
  // Uma semana que já acabou (o sábado ficou para trás) deixa de se perguntar.
  if (addDays(weekStart, 6) < todayInTz(p.link.student.timezone)) return null;
  return { id: p.id, weekStart, days: p.days };
}
