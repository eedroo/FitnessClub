import 'server-only';
import { db } from '@/lib/db';
import { toDbDate, type DateISO } from '@/lib/dates';
import { exerciseText, weeklySetsByMuscle, type WeeklyVolume } from './volume';

/**
 * Volume feito (séries registadas) por grupo muscular entre `from` e `to` (dias locais, inclusive), com as mesmas
 * regras do volume planeado: primário conta a série inteira, secundário meia. Usado na ficha do aluno (últimos 7 dias)
 * e no relatório da semana que o aluno recebe do coach.
 */
export async function doneVolume(userId: string, from: DateISO, to: DateISO): Promise<WeeklyVolume & { sessions: number; totalSets: number }> {
  const [groups, sessions] = await Promise.all([
    db.sessionSet.groupBy({
      by: ['exerciseId'],
      where: { userId, session: { endedAt: { not: null }, date: { gte: toDbDate(from), lte: toDbDate(to) } } },
      _count: { _all: true },
    }),
    db.fitnessSession.count({ where: { userId, endedAt: { not: null }, date: { gte: toDbDate(from), lte: toDbDate(to) } } }),
  ]);
  const muscles = groups.length
    ? await db.exercise.findMany({ where: { id: { in: groups.map((g) => g.exerciseId) } }, select: { id: true, names: true, primaryMuscles: true, secondaryMuscles: true } })
    : [];
  const byId = new Map(muscles.map((m) => [m.id, m]));
  const items = groups.map((g) => ({ sets: g._count._all, primary: byId.get(g.exerciseId)?.primaryMuscles ?? [], secondary: byId.get(g.exerciseId)?.secondaryMuscles ?? [], name: exerciseText(g.exerciseId, byId.get(g.exerciseId)?.names) }));
  return { ...weeklySetsByMuscle(items), sessions, totalSets: items.reduce((n, i) => n + i.sets, 0) };
}
