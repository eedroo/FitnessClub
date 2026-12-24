import 'server-only';
import { db } from '@/lib/db';
import { fromDbDate, todayInTz, type DateISO } from '@/lib/dates';
import { displayName, notifyCoach } from '@/lib/coach/notify';
import { reviewDue, shouldNotifyReview } from '@/lib/coach/review';

export interface DueReview {
  programId: string;
  name: string;
  studentId: string;
  studentName: string;
  reviewAt: DateISO;
}

/** Programas enviados com prazo, por arquivar, dos vínculos ativos (com o fuso do aluno). Duas consultas. */
async function reviewPrograms(where: { coachId?: string; studentId?: string; unnotified?: boolean }) {
  const links = await db.coachLink.findMany({
    where: { status: 'ACTIVE', consentAt: { not: null }, ...(where.coachId && { coachId: where.coachId }), ...(where.studentId && { studentId: where.studentId }) },
    select: { id: true, coachId: true, studentId: true, student: { select: { timezone: true } } },
  });
  if (!links.length) return [];
  const byLink = new Map(links.map((l) => [l.id, l]));
  const programs = await db.fitnessProgram.findMany({
    where: { coachLinkId: { in: [...byLink.keys()] }, coachDraft: false, archivedAt: null, reviewAt: { not: null }, ...(where.unnotified && { reviewNotifiedAt: null }) },
    orderBy: { reviewAt: 'asc' },
    select: { id: true, name: true, userId: true, coachLinkId: true, reviewAt: true, reviewNotifiedAt: true },
  });
  return programs.flatMap((p) => {
    const l = byLink.get(p.coachLinkId!);
    // O programa tem de ser do aluno do vínculo (um programa antigo de outro vínculo não conta).
    return l && l.studentId === p.userId ? [{ ...p, reviewAt: fromDbDate(p.reviewAt!), link: l, today: todayInTz(l.student.timezone) }] : [];
  });
}

/** R54 — «Rever o programa de …» no Hoje do coach (ou só de um aluno, na ficha): os prazos que chegaram. */
export async function dueReviews(coachId: string, studentId?: string): Promise<DueReview[]> {
  const rows = (await reviewPrograms({ coachId, studentId })).filter((p) => reviewDue(p.reviewAt, p.today));
  const names = new Map(await Promise.all([...new Set(rows.map((r) => r.userId))].map(async (id) => [id, await displayName(id)] as const)));
  return rows.map((r) => ({ programId: r.id, name: r.name, studentId: r.userId, studentName: names.get(r.userId) ?? '—', reviewAt: r.reviewAt }));
}

/**
 * R54 — Varredura (de hora a hora): um aviso ao coach por prazo. `reviewNotifiedAt` é marcado antes de avisar, com a
 * condição de ainda estar vazio, para dois corridas ao mesmo tempo não avisarem duas vezes. Mudar o prazo limpa a marca;
 * arquivar o programa ou terminar o vínculo tiram-no da varredura.
 */
export async function notifyDueReviews(): Promise<number> {
  let sent = 0;
  for (const p of await reviewPrograms({ unnotified: true })) {
    if (!shouldNotifyReview({ reviewAt: p.reviewAt, notified: !!p.reviewNotifiedAt, archived: false, draft: false, linkActive: true, studentToday: p.today })) continue;
    const { count } = await db.fitnessProgram.updateMany({ where: { id: p.id, reviewNotifiedAt: null, reviewAt: { not: null } }, data: { reviewNotifiedAt: new Date() } });
    if (!count) continue;
    await notifyCoach(p.link.coachId, 'programReview', `/coach/students/${p.userId}`, { name: await displayName(p.userId), program: p.name }, `coach-review-${p.id}`, { linkId: p.link.id });
    sent++;
  }
  return sent;
}
