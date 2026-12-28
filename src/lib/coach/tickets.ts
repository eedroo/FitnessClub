import 'server-only';
import { db } from '@/lib/db';
import { mediaUrl } from '@/lib/media/private-server';
import { exerciseName } from '@/lib/fitness/library';
import type { AppLocale } from '@/i18n/locales';
import { canCoachRead } from './permissions';

/**
 * Acesso a um chamado: o aluno vê sempre os seus (escreve só com o vínculo ativo); o coach só com vínculo ativo e
 * consentimento (o fim do vínculo corta-lhe o acesso no mesmo instante).
 */
export async function ticketAccess(viewerId: string, ticketId: string) {
  const t = await db.coachTicket.findUnique({
    where: { id: ticketId },
    select: { id: true, studentId: true, linkId: true, status: true, link: { select: { coachId: true, studentId: true, status: true, consentAt: true } } },
  });
  if (!t) return null;
  const isStudent = t.studentId === viewerId;
  const coachOk = canCoachRead(viewerId, t.studentId, t.link);
  if (!isStudent && !coachOk) return null;
  const active = t.link.status === 'ACTIVE' && t.link.consentAt !== null;
  return { ticket: t, isStudent, isCoach: !isStudent, canWrite: active, coachId: t.link.coachId };
}

export interface TicketEntry {
  id: string;
  mine: boolean;
  byCoach: boolean;
  text: string | null;
  media: { url: string; video: boolean } | null;
  createdAt: string;
}

async function mediaView(id: string | null): Promise<TicketEntry['media']> {
  if (!id) return null;
  const m = await db.mediaFile.findUnique({ where: { id }, select: { contentType: true } });
  return m ? { url: await mediaUrl(id), video: m.contentType.startsWith('video/') } : null;
}

/** O chamado completo: pergunta inicial + respostas, com links de ficheiros assinados que expiram. */
export async function ticketThread(viewerId: string, ticketId: string, locale: AppLocale) {
  const t = await db.coachTicket.findUnique({
    where: { id: ticketId },
    select: {
      id: true, studentId: true, sessionId: true, text: true, mediaId: true, status: true, createdAt: true, resolvedAt: true,
      link: { select: { coachId: true } },
      exercise: { select: { id: true, names: true } },
      replies: { orderBy: { createdAt: 'asc' }, select: { id: true, senderId: true, text: true, mediaId: true, createdAt: true } },
    },
  });
  if (!t) return null;
  const entries: TicketEntry[] = [
    { id: t.id, mine: t.studentId === viewerId, byCoach: false, text: t.text, media: await mediaView(t.mediaId), createdAt: t.createdAt.toISOString() },
    ...(await Promise.all(
      t.replies.map(async (r) => ({
        id: r.id,
        mine: r.senderId === viewerId,
        byCoach: r.senderId === t.link.coachId,
        text: r.text,
        media: await mediaView(r.mediaId),
        createdAt: r.createdAt.toISOString(),
      })),
    )),
  ];
  return { id: t.id, studentId: t.studentId, status: t.status, resolvedAt: t.resolvedAt, exerciseId: t.exercise.id, exerciseName: exerciseName(t.exercise.names as Record<string, string>, locale) || '—', entries };
}
