import 'server-only';
import type { CoachReportKind } from '@prisma/client';
import { db } from '@/lib/db';
import { addDays, toDbDate, todayInTz, type DateISO } from '@/lib/dates';
import { reportWeekStart } from '@/lib/weeks';
import { displayName, notifyCoach } from './notify';

/**
 * Relatórios que o aluno recebe do coach (R34): escritos pelo coach ou rascunhados pela IA e aprovados. Um por vínculo,
 * tipo e período (semana de domingo a sábado ou mês). Ficam em «Os meus relatórios» do aluno, mesmo depois do vínculo.
 */
export type SendReportResult = { ok: true; id: string } | { ok: false; reason: 'no_link' | 'exists' };

/** Período de que fala um relatório escrito ou pedido hoje (no fuso do coach): a semana (R34) ou o mês anterior. */
export function reportPeriod(kind: CoachReportKind, today: DateISO): DateISO {
  return kind === 'WEEKLY' ? reportWeekStart(today) : `${addDays(`${today.slice(0, 7)}-01`, -1).slice(0, 7)}-01`;
}

export async function coachToday(coachId: string): Promise<DateISO> {
  const u = await db.user.findUnique({ where: { id: coachId }, select: { timezone: true } });
  return todayInTz(u?.timezone ?? 'UTC');
}

/** Relatório já enviado ao aluno para esse período (com o vínculo ativo deste coach). */
export async function sentReport(coachId: string, studentId: string, kind: CoachReportKind, periodStart: DateISO) {
  return db.coachReport.findFirst({
    where: { kind, periodStart: toDbDate(periodStart), link: { coachId, studentId, status: 'ACTIVE' } },
    select: { id: true, text: true, sentAt: true, byAi: true },
  });
}

/** Envia ao aluno (só com o vínculo ativo e consentimento) e avisa-o com um push que abre o relatório. */
export async function sendReport(input: {
  coachId: string;
  studentId: string;
  kind: CoachReportKind;
  periodStart: DateISO;
  text: string;
  focus?: string[];
  aiRequestId?: string;
}): Promise<SendReportResult> {
  const link = await db.coachLink.findFirst({ where: { coachId: input.coachId, studentId: input.studentId, status: 'ACTIVE', consentAt: { not: null } }, select: { id: true } });
  if (!link) return { ok: false, reason: 'no_link' };
  const start = toDbDate(input.periodStart);
  if (await db.coachReport.findUnique({ where: { linkId_kind_periodStart: { linkId: link.id, kind: input.kind, periodStart: start } }, select: { id: true } })) return { ok: false, reason: 'exists' };
  let id: string;
  try {
    id = (
      await db.coachReport.create({
        data: { linkId: link.id, studentId: input.studentId, kind: input.kind, periodStart: start, text: input.text, focus: input.focus ?? [], byAi: !!input.aiRequestId, aiRequestId: input.aiRequestId },
        select: { id: true },
      })
    ).id;
  } catch {
    return { ok: false, reason: 'exists' }; // dois envios ao mesmo tempo: o índice único decide
  }
  const name = await displayName(input.coachId);
  await notifyCoach(input.studentId, input.kind === 'WEEKLY' ? 'retroApproved' : 'monthlyReport', `/coach-reports/${id}`, { name }, `coach-report-${input.kind}`);
  return { ok: true, id };
}

/** Relatórios por ler do aluno (para o número em «O meu coach»). */
export async function unseenReports(studentId: string): Promise<number> {
  return db.coachReport.count({ where: { studentId, seenAt: null } });
}
