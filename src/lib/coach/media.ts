import 'server-only';
import type { MediaKind } from '@prisma/client';
import { db } from '@/lib/db';
import { getCoachContext } from './server';

/**
 * Pode enviar este tipo de ficheiro privado? Documento: módulo visível; chat e chamados: vínculo ativo; foto de
 * acompanhamento: quem deu o consentimento de dados de saúde (é a foto de um registo de peso).
 */
export async function mayUploadPrivate(uid: string, kind: MediaKind): Promise<boolean> {
  if (kind === 'PROGRESS') return !!(await db.user.findUnique({ where: { id: uid }, select: { wellbeingConsentAt: true } }))?.wellbeingConsentAt;
  const ctx = await getCoachContext(uid);
  if (kind === 'COACH_DOC') return ctx.visible;
  if (ctx.studentLink) return true;
  const asCoach = await db.coachLink.count({ where: { coachId: uid, status: 'ACTIVE', consentAt: { not: null } } });
  return asCoach > 0;
}
