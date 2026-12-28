import 'server-only';
import { db } from '@/lib/db';
import { mediaUrl } from '@/lib/media/private-server';
import { canChat, canReadChatArchive } from './permissions';

/** Chat 1:1 do vínculo: acesso (ler/escrever) e mensagens com links de fotos assinados que expiram. */
export interface ChatMessageView {
  id: string;
  mine: boolean;
  text: string | null;
  photoUrl: string | null;
  createdAt: string;
  read: boolean;
  hidden: boolean;
  /** R34: resposta a um comentário do coach num treino: o comentário e o treino citados por cima da mensagem. */
  quote: { text: string; workout: string | null; date: string; sessionId: string } | null;
}

const linkSelect = { id: true, coachId: true, studentId: true, status: true, consentAt: true } as const;

export async function chatAccess(viewerId: string, linkId: string) {
  const link = await db.coachLink.findUnique({ where: { id: linkId }, select: linkSelect });
  if (!link || !canReadChatArchive(viewerId, link)) return null;
  const otherId = link.coachId === viewerId ? link.studentId : link.coachId;
  return { link, otherId, isCoach: link.coachId === viewerId, canWrite: canChat(viewerId, otherId, link) };
}

/** Mensagens (as últimas `take`, ou só as depois de `afterId`), e marca como lidas as da outra pessoa. */
export async function chatMessages(viewerId: string, linkId: string, opts: { afterId?: string; take?: number } = {}): Promise<ChatMessageView[]> {
  let after: Date | undefined;
  if (opts.afterId) after = (await db.coachMessage.findFirst({ where: { id: opts.afterId, linkId }, select: { createdAt: true } }))?.createdAt;
  const rows = await db.coachMessage.findMany({
    where: { linkId, ...(after ? { createdAt: { gt: after } } : {}) },
    orderBy: { createdAt: 'desc' },
    take: opts.take ?? 100,
    select: {
      id: true,
      senderId: true,
      text: true,
      mediaId: true,
      createdAt: true,
      readAt: true,
      hiddenAt: true,
      comment: { select: { text: true, sessionId: true, session: { select: { date: true, workout: { select: { name: true } } } } } },
    },
  });
  rows.reverse();
  const unread = rows.filter((r) => r.senderId !== viewerId && !r.readAt).map((r) => r.id);
  if (unread.length) await db.coachMessage.updateMany({ where: { id: { in: unread } }, data: { readAt: new Date() } });
  return Promise.all(
    rows.map(async (r) => ({
      id: r.id,
      mine: r.senderId === viewerId,
      text: r.hiddenAt ? null : r.text,
      photoUrl: r.mediaId && !r.hiddenAt ? await mediaUrl(r.mediaId) : null,
      createdAt: r.createdAt.toISOString(),
      read: !!r.readAt || unread.includes(r.id),
      hidden: !!r.hiddenAt,
      quote: r.comment && !r.hiddenAt ? { text: r.comment.text, workout: r.comment.session.workout?.name ?? null, date: r.comment.session.date.toISOString().slice(0, 10), sessionId: r.comment.sessionId } : null,
    })),
  );
}

/** Mensagens por ler, por vínculo, para quem vê. */
export async function unreadByLink(viewerId: string, linkIds: string[]): Promise<Map<string, number>> {
  if (!linkIds.length) return new Map();
  const rows = await db.coachMessage.groupBy({ by: ['linkId'], where: { linkId: { in: linkIds }, senderId: { not: viewerId }, readAt: null }, _count: { _all: true } });
  return new Map(rows.map((r) => [r.linkId, r._count._all]));
}

/** Número no separador Mensagens do coach (R64): só as mensagens dos alunos ativos ainda não lidas; as dúvidas abertas contam no separador Dúvidas. */
export async function coachInboxCount(coachId: string): Promise<number> {
  return db.coachMessage.count({ where: { link: { coachId, status: 'ACTIVE', consentAt: { not: null } }, senderId: { not: coachId }, readAt: null, hiddenAt: null } });
}
