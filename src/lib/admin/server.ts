import 'server-only';
import { cache } from 'react';
import { db } from '@/lib/db';
import { autoTrainIds } from '@/lib/bots/server';
import { premiumWhere, type QueueInput, type SignupRow, type TrainingRow } from './home';

const DAY = 86_400_000;

/** R83 — «Por tratar» do Início e as contagens de Mais: só totais e a data mais antiga. */
export const adminQueue = cache(async (): Promise<QueueInput> => {
  const [reports, passwords, coaches, premiumRequests, coachPlanRequests, ideas] = await Promise.all([
    db.report.aggregate({ where: { resolvedAt: null }, _count: { _all: true }, _min: { createdAt: true } }),
    db.passwordResetRequest.aggregate({ where: { resolvedAt: null }, _count: { _all: true }, _min: { createdAt: true } }),
    db.coachProfile.aggregate({ where: { status: 'PENDING' }, _count: { _all: true }, _min: { submittedAt: true } }),
    db.user.count({ where: { premiumRequestedAt: { not: null }, plan: 'FREE' } }),
    db.coachProfile.count({ where: { paidRequestedAt: { not: null } } }),
    db.featureRequest.groupBy({ by: ['userId'], where: { status: 'NEW' }, _count: { _all: true } }),
  ]);
  return {
    reports: { count: reports._count._all, oldest: reports._min.createdAt },
    passwords: { count: passwords._count._all, oldest: passwords._min.createdAt },
    coaches: { count: coaches._count._all, oldest: coaches._min.submittedAt },
    premiumRequests,
    coachPlanRequests,
    ideas: { count: ideas.reduce((s, g) => s + g._count._all, 0), people: ideas.length },
  };
});

/**
 * Registos e treinos dos últimos 28 dias, sem bots nem contas de teste. «Treinar» é uma sessão terminada com séries
 * ou uma atividade. Só as colunas mínimas (quem e quando).
 */
export async function adminWeekRows(now = new Date()): Promise<{ signups: SignupRow[]; trainings: TrainingRow[] }> {
  const since = new Date(now.getTime() - 28 * DAY);
  const tests = await autoTrainIds();
  const human = { isBot: false, ...(tests.length && { id: { notIn: tests } }) };
  const [signups, sessions, activities] = await Promise.all([
    db.user.findMany({ where: { ...human, createdAt: { gte: since } }, select: { id: true, createdAt: true } }),
    db.fitnessSession.findMany({ where: { endedAt: { gte: since }, sets: { some: {} }, user: human }, select: { userId: true, endedAt: true } }),
    db.activity.findMany({ where: { startedAt: { gte: since }, user: human }, select: { userId: true, startedAt: true } }),
  ]);
  return {
    signups: signups.map((u) => ({ userId: u.id, createdAt: u.createdAt })),
    trainings: [...sessions.map((s) => ({ userId: s.userId, at: s.endedAt! })), ...activities.map((a) => ({ userId: a.userId, at: a.startedAt }))],
  };
}

/** Treinos de uma página de pessoas: quantos e o último (sessões com séries e atividades). */
export async function trainingStats(userIds: string[]): Promise<Map<string, { workouts: number; last: Date | null }>> {
  if (!userIds.length) return new Map();
  const [sessions, activities] = await Promise.all([
    db.fitnessSession.groupBy({ by: ['userId'], where: { userId: { in: userIds }, endedAt: { not: null }, sets: { some: {} } }, _count: { _all: true }, _max: { endedAt: true } }),
    db.activity.groupBy({ by: ['userId'], where: { userId: { in: userIds } }, _count: { _all: true }, _max: { startedAt: true } }),
  ]);
  const out = new Map<string, { workouts: number; last: Date | null }>();
  const add = (id: string, n: number, at: Date | null) => {
    const cur = out.get(id) ?? { workouts: 0, last: null };
    out.set(id, { workouts: cur.workouts + n, last: at && (!cur.last || at > cur.last) ? at : cur.last });
  };
  for (const s of sessions) add(s.userId, s._count._all, s._max.endedAt);
  for (const a of activities) add(a.userId, a._count._all, a._max.startedAt);
  return out;
}

export { premiumWhere };
