import 'server-only';
import { db } from '@/lib/db';
import { displayName, notifyCoach } from './notify';

/** Anamnese respondida: avisa o coach (a entrega 5 gera aqui o rascunho do programa). */
export async function onAnamnesisCompleted(linkId: string): Promise<void> {
  const link = await db.coachLink.findUnique({ where: { id: linkId }, select: { coachId: true, studentId: true } });
  if (!link) return;
  await notifyCoach(link.coachId, 'anamnesisDone', `/coach/students/${link.studentId}`, { name: await displayName(link.studentId) });
}
