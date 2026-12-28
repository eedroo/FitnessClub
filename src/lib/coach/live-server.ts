import { db } from '@/lib/db';
import { LIVE_WINDOW_MS, liveSession } from './live';

/** R76: sessão por terminar do aluno num destes treinos, começada há menos de 4 horas (uma consulta). */
export async function liveTraining(studentId: string, workoutIds: string[], now = new Date()) {
  if (!workoutIds.length) return null;
  const rows = await db.fitnessSession.findMany({
    where: { userId: studentId, endedAt: null, workoutId: { in: workoutIds }, startedAt: { gt: new Date(now.getTime() - LIVE_WINDOW_MS) } },
    select: { workoutId: true, startedAt: true, endedAt: true },
    orderBy: { startedAt: 'desc' },
    take: 1,
  });
  return liveSession(rows, workoutIds, now);
}
