'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { getConfig } from '@/lib/config/server';
import { fromDbDate, toDbDate } from '@/lib/dates';
import { chatAccess } from '@/lib/coach/chat';
import { chatPushKey, chatSendBlock } from '@/lib/coach/chat-rules';
import { displayName, notifyCoach } from '@/lib/coach/notify';
import { coachToday, reportPeriod, sendReport } from '@/lib/coach/reports';
import { askWeekPlan } from '@/lib/coach/week-plan-server';

/** R34: relatórios escritos pelo coach, envio do relatório do mês e resposta do aluno a um comentário de treino. */
type Result = { ok: true } | { ok: false; error: string };
const fail = (error = 'common.errors.generic') => ({ ok: false as const, error });
const id = z.string().min(1).max(40);

async function me(): Promise<string | null> {
  return (await auth())?.user?.id ?? null;
}

const writeSchema = z.object({ studentId: id, kind: z.enum(['WEEKLY', 'MONTHLY']), text: z.string().trim().min(1).max(2000), askDays: z.boolean() });

/** O coach escreve ele mesmo o relatório da semana (ou do mês) e envia-o. O rascunho da IA desse período, se houver, fica descartado. */
export async function writeReport(studentId: string, kind: 'WEEKLY' | 'MONTHLY', text: string, askDays = false): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = writeSchema.safeParse({ studentId, kind, text, askDays });
  if (!p.success) return fail('coach.reports.errors.text');
  const period = reportPeriod(p.data.kind, await coachToday(uid));
  const sent = await sendReport({ coachId: uid, studentId: p.data.studentId, kind: p.data.kind, periodStart: period, text: p.data.text });
  if (!sent.ok) return fail(`coach.reports.errors.${sent.reason}`);
  await db.aiRequest.updateMany({
    where: { userId: p.data.studentId, coachId: uid, kind: p.data.kind === 'WEEKLY' ? 'COACH_RETRO' : 'COACH_MONTHLY', weekStart: toDbDate(period), approvedAt: null, status: { in: ['DONE', 'PENDING'] } },
    data: { status: 'DISCARDED' },
  });
  if (p.data.askDays && p.data.kind === 'WEEKLY') await askWeekPlan(uid, p.data.studentId);
  revalidatePath(`/coach/students/${p.data.studentId}`);
  return { ok: true };
}

/** Envia ao aluno o relatório do mês que a IA rascunhou (com o texto revisto pelo coach). */
export async function sendMonthlyReport(studentId: string, text: string): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = z.object({ studentId: id, text: z.string().trim().min(1).max(2000) }).safeParse({ studentId, text });
  if (!p.success) return fail('coach.reports.errors.text');
  const r = await db.aiRequest.findFirst({
    where: { coachId: uid, userId: p.data.studentId, kind: 'COACH_MONTHLY', status: 'DONE', approvedAt: null },
    orderBy: { weekStart: 'desc' },
    select: { id: true, weekStart: true, result: true },
  });
  if (!r?.weekStart) return fail();
  const focus = ((r.result as { focus?: string[] } | null)?.focus ?? []).slice(0, 5);
  const sent = await sendReport({ coachId: uid, studentId: p.data.studentId, kind: 'MONTHLY', periodStart: fromDbDate(r.weekStart), text: p.data.text, focus, aiRequestId: r.id });
  if (!sent.ok) return fail(`coach.reports.errors.${sent.reason}`);
  await db.aiRequest.update({ where: { id: r.id }, data: { approvedAt: new Date() } });
  revalidatePath(`/coach/students/${p.data.studentId}`);
  return { ok: true };
}

/** R56 — Descartar o rascunho do relatório do mês (a IA não volta a escrever esse mês sozinha; o coach pode escrevê-lo). */
export async function discardMonthlyReport(studentId: string): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  if (!id.safeParse(studentId).success) return fail();
  const n = await db.aiRequest.updateMany({ where: { coachId: uid, userId: studentId, kind: 'COACH_MONTHLY', status: 'DONE', approvedAt: null }, data: { status: 'DISCARDED' } });
  if (!n.count) return fail();
  revalidatePath(`/coach/students/${studentId}`);
  revalidatePath('/coach');
  return { ok: true };
}

/** O comentário do coach num treino do aluno, se for desse aluno. */
async function ownComment(uid: string, commentId: string) {
  const c = await db.coachComment.findUnique({ where: { id: commentId }, select: { id: true, linkId: true, sessionId: true, session: { select: { userId: true } } } });
  return c && c.session.userId === uid ? c : null;
}

/**
 * O aluno responde a um comentário do coach: a resposta vai para o chat com o coach, com o comentário e o treino
 * citados por cima (como quem partilha o comentário na conversa).
 */
export async function replyToComment(commentId: string, text: string): Promise<{ ok: true; linkId: string } | { ok: false; error: string }> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = z.object({ commentId: id, text: z.string().trim().min(1).max(2000) }).safeParse({ commentId, text });
  if (!p.success) return fail();
  const c = await ownComment(uid, p.data.commentId);
  if (!c) return fail();
  const access = await chatAccess(uid, c.linkId);
  const cfg = (await getConfig()).coach;
  const sentToday = access ? await db.coachMessage.count({ where: { senderId: uid, createdAt: { gte: new Date(Date.now() - 86_400_000) } } }) : 0;
  const block = chatSendBlock({ canRead: !!access, canWrite: !!access?.canWrite, sentToday, perDay: cfg.chatPerDay, hasText: true, hasPhoto: false });
  if (block) return fail(`coach.chat.errors.${block}`);
  await db.coachMessage.create({ data: { linkId: c.linkId, senderId: uid, text: p.data.text, commentId: c.id } });
  await db.coachComment.updateMany({ where: { id: c.id, seenAt: null }, data: { seenAt: new Date() } });
  const unread = await db.coachMessage.count({ where: { linkId: c.linkId, senderId: uid, readAt: null } });
  const key = chatPushKey(unread);
  const name = await displayName(uid);
  // R55: o aviso ao coach abre a conversa do treino (a resposta continua também no chat).
  await notifyCoach(access!.otherId, key, `/sessions/${c.sessionId}/conversation`, key === 'chat' ? { name, text: p.data.text.slice(0, 120) } : { name, n: unread }, `coach-chat-${c.linkId}`, {
    linkId: c.linkId,
    key: 'commentReply',
    data: { name, text: p.data.text.slice(0, 120) },
  });
  // Sem revalidar o layout aqui: o pop-up mostra «resposta enviada» e só ao fechar se atualiza (e abre o seguinte, se houver).
  return { ok: true, linkId: c.linkId };
}

/** R55 — Resposta na conversa do treino: responde ao último comentário do coach nesse treino (mesmas regras do chat). */
export async function replyInThread(sessionId: string, text: string): Promise<{ ok: true; linkId: string } | { ok: false; error: string }> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  if (!id.safeParse(sessionId).success) return fail();
  const last = await db.coachComment.findFirst({ where: { sessionId, session: { userId: uid } }, orderBy: { createdAt: 'desc' }, select: { id: true } });
  if (!last) return fail();
  const res = await replyToComment(last.id, text);
  if (res.ok) revalidatePath(`/sessions/${sessionId}/conversation`);
  return res;
}

/** «Fechar» o aviso do comentário: fica visto (continua no resumo do treino). */
export async function dismissComment(commentId: string): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  if (!id.safeParse(commentId).success) return fail();
  const c = await ownComment(uid, commentId);
  if (!c) return fail();
  await db.coachComment.updateMany({ where: { id: c.id, seenAt: null }, data: { seenAt: new Date() } });
  revalidatePath('/', 'layout');
  return { ok: true };
}

/**
 * R49: depois de abrir um relatório por ler (marcado como lido ao abrir a página), o Hoje e o Eu deixam de mostrar o
 * pedido; isto limpa a cache do router para o «voltar» não mostrar o cartão antigo.
 */
export async function refreshCoachTasks(): Promise<Result> {
  if (!(await me())) return fail('common.errors.unauthorized');
  revalidatePath('/');
  revalidatePath('/corpo');
  return { ok: true };
}
