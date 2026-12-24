import 'server-only';
import { db } from '@/lib/db';
import { translatorFor } from '@/i18n/translator';
import { displayName, notifyCoach } from './notify';

/**
 * R36: o aluno terminou um treino (com séries): o coach do vínculo ativo recebe um aviso que abre esse treino na
 * ficha do aluno (onde vê as séries e pode comentar). Só na primeira vez que o treino termina.
 */
export async function notifyCoachTrained(userId: string, sessionId: string): Promise<boolean> {
  const s = await db.fitnessSession.findFirst({
    where: { id: sessionId, userId, endedAt: { not: null } },
    select: { workout: { select: { name: true } }, _count: { select: { sets: true } } },
  });
  if (!s || s._count.sets === 0) return false;
  const link = await db.coachLink.findFirst({ where: { studentId: userId, status: 'ACTIVE', consentAt: { not: null } }, select: { id: true, coachId: true } });
  if (!link) return false;
  const coach = await db.user.findUnique({ where: { id: link.coachId }, select: { locale: true } });
  const workout = s.workout?.name ?? translatorFor(coach?.locale ?? 'PT_PT')('coach.commentSheet.freeWorkout');
  await notifyCoach(link.coachId, 'studentTrained', `/coach/students/${userId}/sessions/${sessionId}`, { name: await displayName(userId), workout, sets: s._count.sets }, `coach-trained-${sessionId}`, { linkId: link.id });
  return true;
}
