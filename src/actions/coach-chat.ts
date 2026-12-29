'use server';

import { alertAdmins } from '@/lib/admin/alerts';
import { z } from 'zod';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { getConfig } from '@/lib/config/server';
import { ownPrivateUrl, PRIVATE_TYPES } from '@/lib/media/private';
import { chatAccess, chatMessages, type ChatMessageView } from '@/lib/coach/chat';
import { chatPushKey, chatSendBlock } from '@/lib/coach/chat-rules';
import { displayName, notifyCoach } from '@/lib/coach/notify';
import { reportReasonSchema } from '@/lib/social/rules';

/** Chat 1:1 do Módulo Coach: enviar, ler as novas (só enquanto o ecrã está aberto) e denunciar. */
type Result<T = undefined> = ({ ok: true } & (T extends undefined ? object : { data: T })) | { ok: false; error: string };
const fail = (error = 'common.errors.generic') => ({ ok: false as const, error });

async function me(): Promise<string | null> {
  return (await auth())?.user?.id ?? null;
}

const id = z.string().min(1).max(40);
const photoSchema = z.object({ url: z.string().min(10).max(600), contentType: z.string().max(80), size: z.number().int().positive() });

export async function sendChatMessage(linkId: string, input: { text?: string; photo?: z.input<typeof photoSchema> }): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = z.object({ linkId: id, text: z.string().trim().max(2000).optional(), photo: photoSchema.optional() }).safeParse({ linkId, ...input });
  if (!p.success) return fail();
  const access = await chatAccess(uid, p.data.linkId);
  const cfg = (await getConfig()).coach;
  const since = new Date(Date.now() - 86_400_000);
  const sentToday = access ? await db.coachMessage.count({ where: { senderId: uid, createdAt: { gte: since } } }) : 0;
  const block = chatSendBlock({ canRead: !!access, canWrite: !!access?.canWrite, sentToday, perDay: cfg.chatPerDay, hasText: !!p.data.text, hasPhoto: !!p.data.photo });
  if (block) return fail(`coach.chat.errors.${block}`);
  let mediaId: string | null = null;
  if (p.data.photo) {
    const ph = p.data.photo;
    if (!ownPrivateUrl(ph.url, uid, 'CHAT') || !PRIVATE_TYPES.CHAT.includes(ph.contentType) || ph.size > cfg.imageMaxBytes) return fail('coach.chat.errors.photo');
    mediaId = (await db.mediaFile.create({ data: { ownerId: uid, kind: 'CHAT', url: ph.url, contentType: ph.contentType, size: ph.size } })).id;
  }
  await db.coachMessage.create({ data: { linkId: p.data.linkId, senderId: uid, text: p.data.text || null, mediaId } });
  // Push agrupado (tag por conversa): uma por ler mostra o texto, várias mostram a contagem.
  const unread = await db.coachMessage.count({ where: { linkId: p.data.linkId, senderId: uid, readAt: null } });
  const name = await displayName(uid);
  const key = chatPushKey(unread);
  const preview = p.data.text ? p.data.text.slice(0, 120) : '📷';
  await notifyCoach(access!.otherId, key, `/chat/${p.data.linkId}`, key === 'chat' ? { name, text: preview } : { name, n: unread }, `coach-chat-${p.data.linkId}`);
  return { ok: true };
}

/** As mensagens novas desde `afterId` (o ecrã do chat chama isto de N em N segundos, só enquanto está aberto). */
export async function fetchChatMessages(linkId: string, afterId?: string): Promise<Result<{ messages: ChatMessageView[]; canWrite: boolean; readIds: string[] }>> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  if (!id.safeParse(linkId).success || (afterId && !id.safeParse(afterId).success)) return fail();
  const access = await chatAccess(uid, linkId);
  if (!access) return fail('coach.chat.errors.no_access');
  // Também as minhas mensagens recentes que a outra pessoa já leu (para o «lida»).
  const [messages, read] = await Promise.all([
    chatMessages(uid, linkId, { afterId }),
    db.coachMessage.findMany({ where: { linkId, senderId: uid, readAt: { not: null } }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true } }),
  ]);
  return { ok: true, data: { messages, canWrite: access.canWrite, readIds: read.map((r) => r.id) } };
}

/** Denunciar uma mensagem (usa a moderação da comunidade: aparece em Admin › Denúncias). */
export async function reportChatMessage(messageId: string, reason: string): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = z.object({ messageId: id, reason: reportReasonSchema }).safeParse({ messageId, reason });
  if (!p.success) return fail();
  const msg = await db.coachMessage.findUnique({ where: { id: p.data.messageId }, select: { senderId: true, linkId: true } });
  if (!msg || msg.senderId === uid || !(await chatAccess(uid, msg.linkId))) return fail();
  if ((await db.report.count({ where: { reporterId: uid, createdAt: { gte: new Date(Date.now() - 86_400_000) } } })) >= 30) return fail('social.errors.limit');
  await db.report.create({ data: { reporterId: uid, target: 'COACH_MESSAGE', targetId: p.data.messageId, reason: p.data.reason } });
  await alertAdmins('report', 'Denúncia nova', 'Há denúncias por tratar na comunidade.', '/admin/reports');
  return { ok: true };
}
