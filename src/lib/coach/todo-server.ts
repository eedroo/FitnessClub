import 'server-only';
import { cache } from 'react';
import { db } from '@/lib/db';
import { addDays, fromDbDate, todayInTz, type DateISO } from '@/lib/dates';
import { dbToAppLocale } from '@/i18n/locales';
import { exerciseName, type ExerciseNames } from '@/lib/fitness/library';
import { coachStudents, type StudentRow } from './area';
import { healthFlags } from './anamnesis';
import { buildTodo, type FromStudentItem, type TodoItem } from './todo';

export interface CoachTodo {
  waiting: TodoItem[];
  fromStudent: FromStudentItem[];
}

/**
 * R56 — «Por tratar» do coach, a mesma função no Hoje, na página Por tratar e na ficha (com `studentId`). Número fixo
 * de consultas, seja qual for o número de alunos: os alunos (as de `coachStudents`, ou as linhas já carregadas), e
 * uma consulta por fonte (trocas, dúvidas, programas, rascunhos da IA, anamneses, vínculos, fechos semanais,
 * formulários, nomes dos exercícios).
 */
export const coachTodo = cache(async (coachId: string, studentId?: string, loaded?: StudentRow[]): Promise<CoachTodo> => {
  const all = loaded ?? (await coachStudents(coachId));
  const rows = studentId ? all.filter((r) => r.studentId === studentId) : all;
  if (!rows.length) return { waiting: [], fromStudent: [] };
  const linkIds = rows.map((r) => r.linkId);
  const studentIds = rows.map((r) => r.studentId);
  const since = new Date(Date.now() - 70 * 86_400_000);
  const [swaps, tickets, programs, reports, anamneses, links, weekPlans, forms, coach] = await Promise.all([
    db.coachSwapRequest.findMany({
      where: { linkId: { in: linkIds }, status: 'PENDING' },
      select: { id: true, linkId: true, status: true, createdAt: true, fromExercise: true, toExercise: true, reason: true, item: { select: { workout: { select: { id: true, name: true } } } } },
    }),
    db.coachTicket.findMany({ where: { linkId: { in: linkIds }, status: 'OPEN' }, select: { id: true, linkId: true, status: true, createdAt: true, exerciseId: true, text: true } }),
    db.fitnessProgram.findMany({
      where: { coachLinkId: { in: linkIds }, userId: { in: studentIds }, authorId: coachId, archivedAt: null, OR: [{ coachDraft: true }, { reviewAt: { not: null } }] },
      select: { id: true, coachLinkId: true, name: true, coachDraft: true, reviewAt: true, createdAt: true },
    }),
    // Rascunhos da IA: só o mais recente de cada aluno e tipo conta (é o que a ficha mostra para rever ou descartar).
    db.aiRequest.findMany({
      where: { coachId, userId: { in: studentIds }, kind: { in: ['COACH_RETRO', 'COACH_MONTHLY'] }, weekStart: { gte: since } },
      orderBy: { weekStart: 'desc' },
      select: { id: true, userId: true, kind: true, status: true, approvedAt: true, weekStart: true, createdAt: true },
    }),
    db.coachAnamnesis.findMany({
      where: { userId: { in: studentIds } },
      select: { userId: true, completedAt: true, updatedAt: true, updateRequestedAt: true, injuries: true, limitations: true, conditions: true, clearance: true, notes: true },
    }),
    db.coachLink.findMany({ where: { id: { in: linkIds } }, select: { id: true, acceptedAt: true, anamnesisSeenAt: true, photoRequestedAt: true } }),
    db.coachWeekPlan.findMany({ where: { linkId: { in: linkIds }, answeredAt: null }, select: { id: true, linkId: true, askedAt: true } }),
    db.coachFormResponse.findMany({ where: { linkId: { in: linkIds }, answeredAt: null }, select: { id: true, linkId: true, name: true, sentAt: true } }),
    db.user.findUnique({ where: { id: coachId }, select: { locale: true, timezone: true } }),
  ]);
  const exIds = [...new Set([...swaps.flatMap((s) => [s.fromExercise, s.toExercise]), ...tickets.map((t) => t.exerciseId)])];
  const exRows = exIds.length ? await db.exercise.findMany({ where: { id: { in: exIds } }, select: { id: true, names: true } }) : [];
  const locale = dbToAppLocale(coach?.locale ?? 'PT_PT');
  const exName = new Map(exRows.map((e) => [e.id, exerciseName(e.names as ExerciseNames, locale)]));
  const linkById = new Map(links.map((l) => [l.id, l]));

  // O relatório do mês de que se fala é o do mês anterior (como na ficha); um rascunho mais antigo já não se envia.
  const coachToday = todayInTz(coach?.timezone ?? 'UTC');
  const lastMonth = addDays(`${coachToday.slice(0, 7)}-01`, -1).slice(0, 7);
  const latest = new Map<string, (typeof reports)[number]>();
  for (const r of reports) if (!latest.has(`${r.userId}:${r.kind}`)) latest.set(`${r.userId}:${r.kind}`, r);
  const reportRows = [...latest.values()].filter((r) => r.kind === 'COACH_RETRO' || (r.weekStart && fromDbDate(r.weekStart).slice(0, 7) === lastMonth));

  const result = buildTodo({
    students: rows.map((r) => {
      const l = linkById.get(r.linkId);
      return {
        linkId: r.linkId,
        studentId: r.studentId,
        name: r.name,
        avatarUrl: r.avatarUrl,
        today: r.today,
        acceptedAt: l?.acceptedAt ?? null,
        alerts: r.stats.alerts,
        daysSince: r.stats.daysSince,
        lastDate: r.stats.lastDate,
        trainedToday: r.stats.trainedToday,
        remindedToday: r.remindedToday,
        muted: r.muted,
        photoRequestedAt: l?.photoRequestedAt ?? null,
      };
    }),
    swaps: swaps.map((s) => ({
      id: s.id,
      linkId: s.linkId,
      status: s.status,
      createdAt: s.createdAt,
      from: exName.get(s.fromExercise) ?? '',
      to: exName.get(s.toExercise) ?? '',
      reason: s.reason,
      workoutId: s.item.workout.id,
      workoutName: s.item.workout.name,
    })),
    tickets: tickets.map((t) => ({ id: t.id, linkId: t.linkId, status: t.status, createdAt: t.createdAt, exercise: exName.get(t.exerciseId) ?? '', text: t.text })),
    programs: programs.map((p) => ({
      id: p.id,
      linkId: p.coachLinkId!,
      name: p.name,
      coachDraft: p.coachDraft,
      archived: false,
      reviewAt: p.reviewAt ? (fromDbDate(p.reviewAt) as DateISO) : null,
      createdAt: p.createdAt,
    })),
    reports: reportRows.map((r) => ({ id: r.id, studentId: r.userId, kind: r.kind as 'COACH_RETRO' | 'COACH_MONTHLY', status: r.status, approved: !!r.approvedAt, at: r.createdAt })),
    anamneses: anamneses.map((a) => ({ studentId: a.userId, completedAt: a.completedAt, updatedAt: a.updatedAt, updateRequestedAt: a.updateRequestedAt, flags: healthFlags(a) })),
    anamnesisSeen: Object.fromEntries(links.map((l) => [l.id, l.anamnesisSeenAt])),
    weekPlans: weekPlans.map((w) => ({ id: w.id, linkId: w.linkId, askedAt: w.askedAt, answered: false })),
    forms: forms.map((f) => ({ id: f.id, linkId: f.linkId, name: f.name, sentAt: f.sentAt, answered: false })),
  });
  return result;
});
