import 'server-only';
import type { MediaKind } from '@prisma/client';
import { db } from '@/lib/db';
import { getCoachContext } from './server';

/** Pode enviar este tipo de ficheiro privado? Documento: módulo visível; chat e chamados: vínculo ativo. */
export async function mayUploadPrivate(uid: string, kind: MediaKind): Promise<boolean> {
  const ctx = await getCoachContext(uid);
  if (kind === 'COACH_DOC') return ctx.visible;
  if (ctx.studentLink) return true;
  const asCoach = await db.coachLink.count({ where: { coachId: uid, status: 'ACTIVE', consentAt: { not: null } } });
  return asCoach > 0;
}
