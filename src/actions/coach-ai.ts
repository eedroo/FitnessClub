'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { aiCommentAllowed, canCoachRead } from '@/lib/coach/permissions';
import { isAdminEmail } from '@/lib/admin';
import { dbToAppLocale } from '@/i18n/locales';
import { getSessionSummary } from '@/lib/fitness/queries';
import { callValidated } from '@/lib/ai/server';
import { costMicroUsd } from '@/lib/ai/gemini';
import { coachAiAvailable } from '@/lib/coach/ai';
import { sessionReviews } from '@/lib/coach/session-review-server';
import { COMMENT_RESPONSE_SCHEMA, COMMENT_SYSTEM, checkComment, commentFacts, commentPrompt, fakeComment } from '@/lib/coach/session-comment';
import { askWeekPlan } from '@/lib/coach/week-plan-server';
import { sendReport } from '@/lib/coach/reports';
import { fromDbDate } from '@/lib/dates';
import { requestCoachMonthly, requestCoachWeekly, requestStudentRetro, type AssistantRequestResult } from '@/lib/coach/assistant-server';

/** IA assistente do coach: pedir o resumo/relatório e a fila de aprovação das retrospetivas. */
type Result = { ok: true } | { ok: false; error: string };
const fail = (error = 'common.errors.generic') => ({ ok: false as const, error });

async function me(): Promise<string | null> {
  return (await auth())?.user?.id ?? null;
}

const asResult = (r: AssistantRequestResult): Result => (r === 'queued' || r === 'exists' ? { ok: true } : fail(`coach.ai.errors.${r}`));

export async function generateWeeklyNow(): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const r = asResult(await requestCoachWeekly(uid));
  revalidatePath('/coach');
  return r;
}

export async function generateMonthlyReport(studentId: string): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  if (!z.string().min(1).max(40).safeParse(studentId).success) return fail();
  const r = asResult(await requestCoachMonthly(uid, studentId));
  revalidatePath(`/coach/students/${studentId}`);
  return r;
}

/** Relatório da semana de um aluno (ficha): rascunho para o coach rever e enviar. */
export async function generateStudentRetro(studentId: string): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  if (!z.string().min(1).max(40).safeParse(studentId).success) return fail();
  const r = asResult(await requestStudentRetro(uid, studentId));
  revalidatePath(`/coach/students/${studentId}`);
  return r;
}

/** Retrospetiva pendente deste coach, com o vínculo ainda ativo. */
async function pendingRetro(coachId: string, id: string) {
  const r = await db.aiRequest.findFirst({ where: { id, coachId, kind: 'COACH_RETRO', status: 'DONE', approvedAt: null }, select: { id: true, userId: true, result: true, weekStart: true } });
  if (!r) return null;
  const link = await db.coachLink.findFirst({ where: { coachId, studentId: r.userId, status: 'ACTIVE' }, select: { coachId: true, studentId: true, status: true, consentAt: true } });
  return canCoachRead(coachId, r.userId, link) ? r : null;
}

async function approve(coachId: string, id: string, text?: string, askDays = false): Promise<boolean> {
  const r = await pendingRetro(coachId, id);
  if (!r) return false;
  const original = (r.result as { message?: string } | null)?.message;
  const message = text?.trim() || original;
  if (!message || !r.weekStart) return false;
  // O aluno recebe-o em «Os meus relatórios» (R34). Se o coach já tinha escrito o dessa semana, o rascunho fica descartado.
  const sent = await sendReport({ coachId, studentId: r.userId, kind: 'WEEKLY', periodStart: fromDbDate(r.weekStart), text: message, aiRequestId: r.id });
  if (!sent.ok) {
    if (sent.reason === 'exists') await db.aiRequest.update({ where: { id }, data: { status: 'DISCARDED' } });
    return false;
  }
  await db.aiRequest.update({ where: { id }, data: { approvedAt: new Date(), result: { message, edited: message !== original } as Prisma.InputJsonValue } });
  // Com «perguntar os dias», o planeamento da semana seguinte chega logo a seguir.
  if (askDays) await askWeekPlan(coachId, r.userId);
  return true;
}

/** Aprovar (com o texto revisto pelo coach): só agora o aluno vê a mensagem. */
export async function approveRetro(id: string, text: string, askDays = false): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = z.object({ id: z.string().min(1).max(40), text: z.string().max(600), askDays: z.boolean() }).safeParse({ id, text, askDays });
  if (!p.success) return fail();
  if (!(await approve(uid, p.data.id, p.data.text, p.data.askDays))) return fail();
  revalidatePath('/coach/ai');
  revalidatePath('/coach/students/[id]', 'page');
  return { ok: true };
}

/** «Aprovar todas» (com os textos que o coach editou no ecrã; as outras como estão). */
export async function approveAllRetros(edits: Record<string, string> = {}, askDays = false): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = z.record(z.string().max(40), z.string().max(600)).safeParse(edits);
  if (!p.success || typeof askDays !== 'boolean') return fail();
  const pending = await db.aiRequest.findMany({ where: { coachId: uid, kind: 'COACH_RETRO', status: 'DONE', approvedAt: null }, select: { id: true } });
  for (const r of pending) await approve(uid, r.id, p.data[r.id], askDays);
  revalidatePath('/coach/ai');
  return { ok: true };
}

export async function discardRetro(id: string): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  if (!z.string().min(1).max(40).safeParse(id).success) return fail();
  const n = await db.aiRequest.updateMany({ where: { id, coachId: uid, kind: 'COACH_RETRO', approvedAt: null }, data: { status: 'DISCARDED' } });
  if (!n.count) return fail();
  revalidatePath('/coach/ai');
  revalidatePath('/coach/students/[id]', 'page');
  return { ok: true };
}

// ─── Comentário de treino pela IA (plano avançado) ───────────────────────────────────────────────

/** Máximo de rascunhos por coach por dia e por treino (cada um é uma chamada à IA). */
const COMMENT_DAY_LIMIT = 40;
const COMMENT_SESSION_LIMIT = 5;

/**
 * Rascunho do comentário de um treino do aluno: a IA escreve, o texto vai para a caixa e o coach revê antes de
 * enviar (nada chega ao aluno sem o coach carregar em «Comentar»).
 */
export async function draftSessionComment(sessionId: string): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  const session = await auth();
  const uid = session?.user?.id;
  if (!uid) return fail('common.errors.unauthorized');
  if (!z.string().min(1).max(40).safeParse(sessionId).success) return fail();
  const s = await db.fitnessSession.findUnique({ where: { id: sessionId }, select: { id: true, userId: true } });
  if (!s) return fail();
  const [link, profile, coach] = await Promise.all([
    db.coachLink.findFirst({ where: { coachId: uid, studentId: s.userId, status: 'ACTIVE' }, select: { coachId: true, studentId: true, status: true, consentAt: true } }),
    db.coachProfile.findUnique({ where: { userId: uid }, select: { pro: true, status: true } }),
    db.user.findUnique({ where: { id: uid }, select: { locale: true } }),
  ]);
  if (!canCoachRead(uid, s.userId, link)) return fail();
  if (!aiCommentAllowed(profile, isAdminEmail(session.user?.email))) return fail('coach.review.ai.notAllowed');
  if (!coachAiAvailable()) return fail('coach.ai.errors.unavailable');
  const dayAgo = new Date(Date.now() - 24 * 3600 * 1000);
  const [today, forSession] = await Promise.all([
    db.aiRequest.count({ where: { coachId: uid, kind: 'COACH_COMMENT', createdAt: { gte: dayAgo }, status: { not: 'FAILED' } } }),
    db.aiRequest.count({ where: { coachId: uid, kind: 'COACH_COMMENT', facts: { path: ['sessionId'], equals: s.id }, status: { not: 'FAILED' } } }),
  ]);
  if (today >= COMMENT_DAY_LIMIT || forSession >= COMMENT_SESSION_LIMIT) return fail('coach.ai.errors.quota');
  const locale = dbToAppLocale(coach?.locale ?? 'PT_PT');
  const summary = await getSessionSummary(s.userId, s.id, locale);
  if (!summary) return fail();
  const reviews = await sessionReviews(summary);
  const facts = commentFacts({
    workout: summary.name,
    sets: summary.sets,
    reps: summary.reps,
    volumeGrams: summary.volumeGrams,
    durationSec: summary.durationSec,
    avgRestSec: summary.avgRestSec,
    previous: summary.previous ? { volumeGrams: summary.previous.totals.volumeGrams, sets: summary.previous.totals.sets } : null,
    exercises: summary.byExercise.map((g) => ({ name: g.exercise.name, sets: g.sets, previous: g.previous?.sets ?? null, review: reviews[g.exercise.id]! })),
  });
  const res = await callValidated(
    { system: COMMENT_SYSTEM, prompt: commentPrompt(facts, locale), schema: COMMENT_RESPONSE_SCHEMA as unknown as Record<string, unknown>, temperature: 0.6, fake: () => fakeComment(facts, locale) },
    checkComment,
  );
  await db.aiRequest.create({
    data: {
      userId: s.userId,
      coachId: uid,
      kind: 'COACH_COMMENT',
      status: res.ok ? 'DONE' : 'FAILED',
      error: res.ok ? null : res.reason.slice(0, 500),
      facts: { sessionId: s.id } as Prisma.InputJsonValue,
      result: res.ok ? (res.value as Prisma.InputJsonValue) : undefined,
      finishedAt: new Date(),
      inputTokens: res.inputTokens,
      outputTokens: res.outputTokens,
      costMicroUsd: costMicroUsd(res.inputTokens, res.outputTokens),
      model: res.model || null,
    },
  });
  // Sobrecarga (429) ou fora do ar: diz que é passageiro, em vez de «indisponível».
  return res.ok ? { ok: true, text: res.value.text } : fail(res.transient ? 'coach.ai.errors.busy' : 'coach.ai.errors.unavailable');
}
