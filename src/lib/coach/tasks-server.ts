import 'server-only';
import { cache } from 'react';
import { db } from '@/lib/db';
import { getCoachContext } from '@/lib/coach/server';
import { anamnesisState } from '@/lib/coach/anamnesis';
import { pendingWeekPlan } from '@/lib/coach/week-plan-server';
import { coachTasks, type CoachTask } from '@/lib/coach/tasks';

/** R49 — pedidos do coach por fazer (para o Hoje), com o nome do coach. Usa o contexto do coach já em cache. */
export const getCoachTasks = cache(async (userId: string): Promise<{ coachName: string; tasks: CoachTask[] } | null> => {
  const ctx = await getCoachContext(userId);
  const link = ctx.studentLink;
  if (!link) return null;
  const [weekPlan, forms, row, anamnesis, report] = await Promise.all([
    pendingWeekPlan(userId),
    db.coachFormResponse.findMany({ where: { linkId: link.id, answeredAt: null }, orderBy: { sentAt: 'desc' }, take: 10, select: { id: true, name: true, questions: true } }),
    db.coachLink.findUnique({
      where: { id: link.id },
      select: { photoRequestedAt: true, coach: { select: { name: true, socialProfile: { select: { displayName: true } } } } },
    }),
    db.coachAnamnesis.findUnique({ where: { userId }, select: { completedAt: true, updateRequestedAt: true } }),
    db.coachReport.findFirst({ where: { studentId: userId, seenAt: null }, orderBy: { sentAt: 'desc' }, select: { id: true, kind: true } }),
  ]);
  const tasks = coachTasks({
    active: true,
    weekPlan,
    photoAsked: !!row?.photoRequestedAt,
    forms: forms.map((f) => ({ id: f.id, name: f.name, questions: Array.isArray(f.questions) ? f.questions.length : 0 })),
    anamnesis: anamnesisState(anamnesis),
    report,
  });
  return { coachName: row?.coach.socialProfile?.displayName || row?.coach.name || '—', tasks };
});
