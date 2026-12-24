import 'server-only';
import { db } from '@/lib/db';
import { displayName, notifyCoach } from './notify';

/**
 * Anamnese respondida: dias planeados por omissão e aviso ao coach. Já não há rascunho automático da IA: o coach
 * responde ao briefing (divisão, dias, foco…) em «Gerar com IA» e só então a IA gera.
 */
export async function onAnamnesisCompleted(linkId: string): Promise<void> {
  const link = await db.coachLink.findUnique({ where: { id: linkId }, select: { coachId: true, studentId: true, plannedDays: true, wantsProgram: true } });
  if (!link) return;
  // Dias planeados por omissão: os dias que o aluno indicou na anamnese (o coach muda na ficha).
  if (!link.plannedDays.length) {
    const prof = await db.trainingProfile.findUnique({ where: { userId: link.studentId }, select: { trainingDays: true } });
    if (prof?.trainingDays.length) await db.coachLink.update({ where: { id: linkId }, data: { plannedDays: prof.trainingDays } });
  }
  // O coach é sempre avisado (antes só era quando não se pedia rascunho, e o aviso perdia-se se a IA falhasse).
  await notifyCoach(link.coachId, link.wantsProgram === false ? 'anamnesisDoneFollow' : 'anamnesisDone', link.wantsProgram === false ? `/coach/students/${link.studentId}` : `/coach/students/${link.studentId}/generate`, { name: await displayName(link.studentId) }, undefined, { linkId, key: 'anamnesisDone' });
}
