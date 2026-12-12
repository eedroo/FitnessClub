import 'server-only';
import { db } from '@/lib/db';
import { displayName, notifyCoach } from './notify';
import { requestCoachProgram } from './ai';

/**
 * Anamnese respondida: se o coach ainda não tem programa para este aluno, a IA prepara um rascunho (aviso
 * «rascunho pronto» quando acabar); senão, ou sem IA/quota, avisa só que a anamnese foi respondida.
 */
export async function onAnamnesisCompleted(linkId: string): Promise<void> {
  const link = await db.coachLink.findUnique({ where: { id: linkId }, select: { coachId: true, studentId: true, plannedDays: true, wantsProgram: true } });
  if (!link) return;
  // Dias planeados por omissão: os dias que o aluno indicou na anamnese (o coach muda na ficha).
  if (!link.plannedDays.length) {
    const prof = await db.trainingProfile.findUnique({ where: { userId: link.studentId }, select: { trainingDays: true } });
    if (prof?.trainingDays.length) await db.coachLink.update({ where: { id: linkId }, data: { plannedDays: prof.trainingDays } });
  }
  const existing = await db.fitnessProgram.count({ where: { coachLinkId: linkId, archivedAt: null } });
  const pending = await db.aiRequest.count({ where: { coachId: link.coachId, userId: link.studentId, kind: 'COACH_PROGRAM', status: 'PENDING' } });
  // O coach é sempre avisado (antes só era quando não se pedia rascunho, e o aviso perdia-se se a IA falhasse).
  await notifyCoach(link.coachId, link.wantsProgram === false ? 'anamnesisDoneFollow' : 'anamnesisDone', `/coach/students/${link.studentId}`, { name: await displayName(link.studentId) });
  // Rascunho automático só para quem quer um programa novo (quem quer acompanhamento continua com os seus).
  if (!existing && !pending && link.wantsProgram !== false) await requestCoachProgram(linkId);
}
