'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { getConfig } from '@/lib/config/server';
import { ownPrivateUrl, PRIVATE_TYPES } from '@/lib/media/private';
import { getCoachContext } from '@/lib/coach/server';
import { ticketAccess } from '@/lib/coach/tickets';
import { statusAfterReply, ticketBlock, ticketMediaProblem } from '@/lib/coach/ticket-rules';
import { displayName, notifyCoach } from '@/lib/coach/notify';
import { exerciseName } from '@/lib/fitness/library';
import { dbToAppLocale } from '@/i18n/locales';

/** Chamados por exercício: o aluno pergunta (texto + foto/vídeo), o coach responde e marca como resolvido. */
type Result<T = undefined> = ({ ok: true } & (T extends undefined ? object : { data: T })) | { ok: false; error: string };
const fail = (error = 'common.errors.generic') => ({ ok: false as const, error });

async function me(): Promise<string | null> {
  return (await auth())?.user?.id ?? null;
}

const id = z.string().min(1).max(191);
const mediaSchema = z.object({ url: z.string().min(10).max(600), contentType: z.string().max(80), size: z.number().int().positive(), durationSec: z.number().min(0).max(3600).nullable().optional() });

/** Regista o anexo (só caminhos privados da própria pessoa, tipo e tamanho/duração da config). */
async function saveMedia(uid: string, m: z.infer<typeof mediaSchema> | undefined): Promise<{ id: string | null } | { error: string }> {
  if (!m) return { id: null };
  const cfg = (await getConfig()).coach;
  const problem = ticketMediaProblem(m, cfg, PRIVATE_TYPES.TICKET);
  if (problem || !ownPrivateUrl(m.url, uid, 'TICKET')) return { error: `coach.tickets.errors.${problem ?? 'type'}` };
  const media = await db.mediaFile.create({ data: { ownerId: uid, kind: 'TICKET', url: m.url, contentType: m.contentType, size: m.size } });
  return { id: media.id };
}

async function exerciseLabel(exerciseId: string, userId: string): Promise<string> {
  const [ex, u] = await Promise.all([
    db.exercise.findUnique({ where: { id: exerciseId }, select: { names: true } }),
    db.user.findUnique({ where: { id: userId }, select: { locale: true } }),
  ]);
  return ex ? exerciseName(ex.names as Record<string, string>, dbToAppLocale(u?.locale ?? 'PT_PT')) : '';
}

export async function createTicket(input: { exerciseId: string; sessionId?: string; text: string; media?: z.input<typeof mediaSchema> }): Promise<Result<{ id: string }>> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = z.object({ exerciseId: id, sessionId: id.optional(), text: z.string().trim().max(1000), media: mediaSchema.optional() }).safeParse(input);
  if (!p.success) return fail();
  const ctx = await getCoachContext(uid);
  const link = ctx.studentLink;
  const since = new Date(Date.now() - 86_400_000);
  const [cfg, createdToday, exercise] = await Promise.all([
    getConfig(),
    db.coachTicket.count({ where: { studentId: uid, createdAt: { gte: since } } }),
    db.exercise.findFirst({ where: { id: p.data.exerciseId, OR: [{ source: 'LIBRARY' }, { ownerId: uid }] }, select: { id: true } }),
  ]);
  const block = ticketBlock({ hasActiveCoach: !!link, createdToday, perDay: cfg.coach.ticketsPerDay, hasText: !!p.data.text });
  if (block) return fail(`coach.tickets.errors.${block}`);
  if (!exercise) return fail();
  const sessionId = p.data.sessionId && (await db.fitnessSession.count({ where: { id: p.data.sessionId, userId: uid } })) ? p.data.sessionId : null;
  const media = await saveMedia(uid, p.data.media);
  if ('error' in media) return fail(media.error);
  const ticket = await db.coachTicket.create({ data: { linkId: link!.id, studentId: uid, exerciseId: exercise.id, sessionId, text: p.data.text, mediaId: media.id } });
  await notifyCoach(link!.coachId, 'ticketNew', `/tickets/${ticket.id}`, { name: await displayName(uid), exercise: await exerciseLabel(exercise.id, link!.coachId) }, undefined, { linkId: link!.id });
  revalidatePath('/coach/tickets');
  return { ok: true, data: { id: ticket.id } };
}

export async function replyTicket(ticketId: string, input: { text?: string; media?: z.input<typeof mediaSchema> }): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = z.object({ ticketId: id, text: z.string().trim().max(1000).optional(), media: mediaSchema.optional() }).safeParse({ ticketId, ...input });
  if (!p.success || (!p.data.text && !p.data.media)) return fail('coach.tickets.errors.empty');
  const access = await ticketAccess(uid, p.data.ticketId);
  if (!access) return fail();
  if (!access.canWrite) return fail('coach.tickets.errors.ended');
  const media = await saveMedia(uid, p.data.media);
  if ('error' in media) return fail(media.error);
  await db.$transaction([
    db.coachTicketReply.create({ data: { ticketId: p.data.ticketId, senderId: uid, text: p.data.text || null, mediaId: media.id } }),
    db.coachTicket.update({ where: { id: p.data.ticketId }, data: { status: statusAfterReply(access.isCoach), resolvedAt: null } }),
  ]);
  const to = access.isCoach ? access.ticket.studentId : access.coachId;
  const t = await db.coachTicket.findUnique({ where: { id: p.data.ticketId }, select: { exerciseId: true } });
  await notifyCoach(to, 'ticketReply', `/tickets/${p.data.ticketId}`, { name: await displayName(uid), exercise: await exerciseLabel(t!.exerciseId, to) }, `coach-ticket-${p.data.ticketId}`);
  revalidatePath(`/tickets/${p.data.ticketId}`);
  return { ok: true };
}

/** Marcar como resolvido (o coach, ou o próprio aluno). */
export async function resolveTicket(ticketId: string): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  if (!id.safeParse(ticketId).success) return fail();
  const access = await ticketAccess(uid, ticketId);
  if (!access?.canWrite) return fail();
  const t = await db.coachTicket.update({ where: { id: ticketId }, data: { status: 'RESOLVED', resolvedAt: new Date() }, select: { exerciseId: true } });
  if (access.isCoach) {
    await notifyCoach(access.ticket.studentId, 'ticketResolved', `/tickets/${ticketId}`, { name: await displayName(uid), exercise: await exerciseLabel(t.exerciseId, access.ticket.studentId) }, `coach-ticket-${ticketId}`);
  }
  revalidatePath(`/tickets/${ticketId}`);
  revalidatePath('/coach/tickets');
  return { ok: true };
}
