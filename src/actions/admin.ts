'use server';

import { z } from 'zod';
import { revalidatePath, revalidateTag } from 'next/cache';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/admin';
import { FEATURE_KEYS } from '@/lib/entitlements/features';
import { COACH_FLAG } from '@/lib/coach/flag';
import { CONFIG_KEY, CONFIG_TAG, getConfig } from '@/lib/config/server';
import { configFromForm } from '@/lib/config/fields';
import type { Prisma } from '@prisma/client';
import { notifyCoach } from '@/lib/coach/notify';
import { generateJson } from '@/lib/ai/gemini';
import { pushToUser } from '@/lib/notifications/send';
import { ideaDoneNotification, moderationSuspendNotification, moderationWarnNotification, passwordResetMessage, passwordResetNotification, premiumActiveNotification } from '@/lib/notifications/content';
import { MODERATION_RULES, suspensionEnd, type SuspendLength } from '@/lib/moderation/rules';
import { createAuthToken, MANUAL_RESET_TTL } from '@/lib/auth/tokens';
import { accountLinks } from '@/lib/account/mail';
import { createElement } from 'react';
import { sendEmail } from '@/lib/email/send';
import { RESET_MODE_KEY } from '@/lib/account/reset-mode';
import { auth } from '@/auth';
import { announceRanking, catchUpLeagueWeeks } from '@/lib/social/ranking';
import { removeUserAccount } from '@/lib/account/delete';
import { createSignupInvite, grantInvitedPremium } from '@/lib/coach/signup-invite-server';
import { appUrl } from '@/lib/env';
import { createBots, deleteBots, runAutoTrainDay, runBotsDay, setAutoTrain, setBotsVisible } from '@/lib/bots/server';
import { adminRetryProgram } from '@/lib/ai/server';
import { announceAppBack, announceNewLook } from '@/lib/notifications/broadcast';
import { toDbDate, todayInTz } from '@/lib/dates';
import { logAdmin } from '@/lib/admin/history-server';
import { AUDIENCES, BODY_MAX, BROADCAST_PAGES, gapProblem, localeOf, TITLE_MAX, whenLabel, type BroadcastContent } from '@/lib/admin/broadcast';
import { audienceCount, deliverBroadcast } from '@/lib/admin/broadcast-server';
import { broadcastHash } from '@/lib/admin/broadcast-hash';
import { BROADCAST_GAP_MS } from '@/lib/notifications/broadcast';

export type AdminResult = { ok: true } | { ok: false; error: string };

const featureKey = z.enum(FEATURE_KEYS as [string, ...string[]]);
const userId = z.string().min(1).max(40);

const planSchema = z.object({
  userId,
  plan: z.enum(['FREE', 'PREMIUM']),
  source: z.enum(['MANUAL', 'GIFT']),
  expiresAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
});

/** Plano de uma pessoa. `planSince` = agora quando passa a PREMIUM; FREE limpa origem e fim. */
export async function setUserPlan(
  id: string,
  plan: 'FREE' | 'PREMIUM',
  source: 'MANUAL' | 'GIFT',
  expiresAt: string | null,
): Promise<AdminResult> {
  const { userId: adminId } = await requireAdmin();
  const p = planSchema.safeParse({ userId: id, plan, source, expiresAt });
  if (!p.success) return { ok: false, error: 'Dados inválidos.' };
  const current = await db.user.findUnique({ where: { id: p.data.userId }, select: { plan: true, premiumRequestedAt: true, locale: true } });
  if (!current) return { ok: false, error: 'Utilizador não encontrado.' };
  // Camada de direitos: a «liberação manual» é a fonte; `User.plan` fica como espelho para as listas do admin.
  const now = new Date();
  const endsAt = p.data.plan === 'PREMIUM' && p.data.expiresAt ? new Date(`${p.data.expiresAt}T23:59:59Z`) : null;
  await db.$transaction([
    db.proGrant.updateMany({ where: { userId: p.data.userId, source: 'MANUAL', revokedAt: null }, data: { revokedAt: now } }),
    ...(p.data.plan === 'PREMIUM'
      ? [db.proGrant.create({ data: { userId: p.data.userId, source: 'MANUAL', endsAt, note: p.data.source === 'GIFT' ? 'Oferta' : 'Liberação manual' } })]
      : []),
  ]);
  await db.user.update({
    where: { id: p.data.userId },
    data:
      p.data.plan === 'PREMIUM'
        ? {
            plan: 'PREMIUM',
            planSource: p.data.source,
            planExpiresAt: p.data.expiresAt ? new Date(`${p.data.expiresAt}T23:59:59Z`) : null,
            ...(current.plan !== 'PREMIUM' && { planSince: new Date() }),
            premiumRequestedAt: null,
          }
        : { plan: 'FREE', planSource: null, planExpiresAt: null, planSince: null },
  });
  await logAdmin(adminId, 'plan.set', { targetUserId: p.data.userId, before: { plano: current.plan }, after: { plano: p.data.plan, origem: p.data.plan === 'PREMIUM' ? p.data.source : null, fim: p.data.plan === 'PREMIUM' ? p.data.expiresAt : null } });
  // Tinha pedido no app: avisa que o Premium está activo.
  if (p.data.plan === 'PREMIUM' && current.premiumRequestedAt) {
    await pushToUser(p.data.userId, { ...premiumActiveNotification(current.locale), tag: 'premium-active' }).catch(() => 0);
  }
  revalidatePath(`/admin/users/${p.data.userId}`);
  revalidatePath('/admin/users');
  return { ok: true };
}

/** Recusar (ou arquivar) um pedido de Premium: some da lista sem mudar o plano. */
export async function dismissPremiumRequest(id: string): Promise<AdminResult> {
  const { userId: adminId } = await requireAdmin();
  if (!userId.safeParse(id).success) return { ok: false, error: 'Dados inválidos.' };
  await db.user.updateMany({ where: { id }, data: { premiumRequestedAt: null } });
  await logAdmin(adminId, 'premium.dismiss', { targetUserId: id });
  revalidatePath('/admin/users');
  return { ok: true };
}

/** Excepção por pessoa: `null` apaga (volta a seguir a regra global). */
export async function setFeatureOverride(id: string, key: string, enabled: boolean | null): Promise<AdminResult> {
  const { userId: adminId } = await requireAdmin();
  const p = z.object({ userId, key: featureKey, enabled: z.boolean().nullable() }).safeParse({ userId: id, key, enabled });
  if (!p.success) return { ok: false, error: 'Dados inválidos.' };
  const prev = await db.featureOverride.findUnique({ where: { userId_key: { userId: p.data.userId, key: p.data.key } }, select: { enabled: true } });
  if (p.data.enabled === null) {
    await db.featureOverride.deleteMany({ where: { userId: p.data.userId, key: p.data.key } });
  } else {
    await db.featureOverride.upsert({
      where: { userId_key: { userId: p.data.userId, key: p.data.key } },
      create: { userId: p.data.userId, key: p.data.key, enabled: p.data.enabled },
      update: { enabled: p.data.enabled },
    });
  }
  await logAdmin(adminId, 'feature.override', { targetUserId: p.data.userId, before: { [p.data.key]: prev?.enabled ?? null }, after: { [p.data.key]: p.data.enabled } });
  revalidatePath(`/admin/users/${p.data.userId}`);
  revalidatePath('/admin/features');
  return { ok: true };
}

/** Estado global de uma funcionalidade (efeito imediato, sem novo deploy). */
export async function setFeatureRollout(key: string, rollout: 'HIDDEN' | 'PREMIUM' | 'ALL'): Promise<AdminResult> {
  const { userId: adminId } = await requireAdmin();
  const p = z.object({ key: z.union([featureKey, z.literal(COACH_FLAG)]), rollout: z.enum(['HIDDEN', 'PREMIUM', 'ALL']) }).safeParse({ key, rollout });
  if (!p.success) return { ok: false, error: 'Dados inválidos.' };
  const prev = await db.featureFlag.findUnique({ where: { key: p.data.key }, select: { rollout: true } });
  await db.featureFlag.upsert({ where: { key: p.data.key }, create: p.data, update: { rollout: p.data.rollout } });
  await logAdmin(adminId, 'feature.rollout', { before: { [p.data.key]: prev?.rollout ?? 'origem' }, after: { [p.data.key]: p.data.rollout } });
  revalidatePath('/admin/features');
  return { ok: true };
}

const modelId = z.string().regex(/^gemini-[a-z0-9.-]{1,60}$/);

export type AiModelTest =
  | { ok: true; model: string; ms: number; inputTokens: number; outputTokens: number; answer: string }
  | { ok: false; model: string; ms: number; error: string };

/**
 * Testa um modelo do Gemini com um pedido pequeno (sem dados de ninguém): diz se responde, quanto demora e quantos
 * tokens gasta. Para escolher o modelo antes de o pôr em GEMINI_MODEL na Vercel.
 */
export async function testAiModel(model: string): Promise<AiModelTest> {
  const { userId: adminId } = await requireAdmin();
  const m = modelId.safeParse(model.trim());
  if (!m.success) return { ok: false, model, ms: 0, error: 'Nome de modelo inválido (ex.: gemini-3.5-flash-lite).' };
  await logAdmin(adminId, 'ai.test', { after: { modelo: m.data } });
  const started = Date.now();
  try {
    const res = await generateJson({
      model: m.data,
      system: 'You are a strength coach. Answer in European Portuguese.',
      prompt: 'Give one short tip (max 20 words) for someone starting to bench press, and a 3-exercise push workout with sets and reps.',
      schema: {
        type: 'OBJECT',
        properties: {
          tip: { type: 'STRING' },
          workout: { type: 'ARRAY', items: { type: 'OBJECT', properties: { exercise: { type: 'STRING' }, sets: { type: 'INTEGER' }, reps: { type: 'STRING' } }, required: ['exercise', 'sets', 'reps'] } },
        },
        required: ['tip', 'workout'],
      },
      thinkingBudget: 1024,
      fake: () => ({ tip: 'Omoplatas juntas e pés firmes no chão.', workout: [{ exercise: 'Supino', sets: 3, reps: '6-10' }] }),
    });
    return { ok: true, model: res.model, ms: Date.now() - started, inputTokens: res.inputTokens, outputTokens: res.outputTokens, answer: JSON.stringify(res.json, null, 1).slice(0, 800) };
  } catch (err) {
    return { ok: false, model: m.data, ms: Date.now() - started, error: (err instanceof Error ? err.message : String(err)).slice(0, 600) };
  }
}

// ─── Moderação da comunidade (Fase C) ────────────────────────────────────────────────────────────

/** Esconder ou voltar a mostrar um post ou comentário denunciado e fechar as denúncias dele (R85: com registo). */
export async function moderate(target: 'POST' | 'COMMENT' | 'COACH_MESSAGE', id: string, hide: boolean): Promise<AdminResult> {
  const { userId: adminId } = await requireAdmin();
  const p = z.object({ target: z.enum(['POST', 'COMMENT', 'COACH_MESSAGE']), id: z.string().min(1).max(191) }).safeParse({ target, id });
  if (!p.success) return { ok: false, error: 'Dados inválidos.' };
  await setHidden(p.data.target, p.data.id, hide);
  await db.report.updateMany({ where: { target: p.data.target, targetId: p.data.id, resolvedAt: null }, data: { resolvedAt: new Date() } });
  const author = await authorOf(p.data.target, p.data.id);
  if (author && hide) await db.moderationAction.create({ data: { userId: author, adminId, kind: 'HIDE', target: p.data.target, targetId: p.data.id } });
  await logAdmin(adminId, hide ? 'report.hide' : 'report.show', { targetUserId: author, after: { alvo: p.data.target } });
  revalidatePath('/admin/reports');
  return { ok: true };
}

/** Fechar uma denúncia sem acção (e as outras abertas do mesmo conteúdo). */
export async function dismissReport(id: string): Promise<AdminResult> {
  await requireAdmin();
  return handleReport(id, 'dismiss');
}

async function setHidden(target: 'POST' | 'COMMENT' | 'COACH_MESSAGE', id: string, hide: boolean) {
  const data = { hiddenAt: hide ? new Date() : null };
  if (target === 'POST') await db.post.updateMany({ where: { id }, data });
  else if (target === 'COACH_MESSAGE') await db.coachMessage.updateMany({ where: { id }, data });
  else await db.postComment.updateMany({ where: { id }, data });
}

/** Autor do conteúdo denunciado (ou a própria pessoa, numa denúncia de perfil). */
async function authorOf(target: 'POST' | 'COMMENT' | 'COACH_MESSAGE' | 'USER', id: string): Promise<string | null> {
  if (target === 'USER') return (await db.user.findUnique({ where: { id }, select: { id: true } }))?.id ?? null;
  if (target === 'POST') return (await db.post.findUnique({ where: { id }, select: { authorId: true } }))?.authorId ?? null;
  if (target === 'COMMENT') return (await db.postComment.findUnique({ where: { id }, select: { authorId: true } }))?.authorId ?? null;
  return (await db.coachMessage.findUnique({ where: { id }, select: { senderId: true } }))?.senderId ?? null;
}

export type ReportDecision = 'dismiss' | 'hide' | 'warn' | 'suspend' | 'contact';

/**
 * R85 — Tratar uma denúncia: está tudo bem; esconder; esconder e avisar a pessoa da regra; suspender da comunidade
 * (7 dias, 30 dias ou sem fim, e o conteúdo fica escondido); ou, na auto-lesão, marcar que a pessoa foi contactada com
 * cuidado. Fecha todas as denúncias abertas do mesmo conteúdo. Quem denunciou nunca é revelado à pessoa.
 */
export async function handleReport(reportId: string, decision: ReportDecision, opts: { rule?: string; length?: SuspendLength } = {}): Promise<AdminResult> {
  const { userId: adminId } = await requireAdmin();
  const p = z
    .object({
      reportId: z.string().min(1).max(191),
      decision: z.enum(['dismiss', 'hide', 'warn', 'suspend', 'contact']),
      rule: z.enum(MODERATION_RULES).optional(),
      length: z.enum(['d7', 'd30', 'forever']).optional(),
    })
    .safeParse({ reportId, decision, ...opts });
  if (!p.success) return { ok: false, error: 'Dados inválidos.' };
  const { decision: d, rule, length } = p.data;
  if ((d === 'warn' || d === 'suspend') && !rule) return { ok: false, error: 'Escolhe a regra que foi quebrada.' };
  if (d === 'suspend' && !length) return { ok: false, error: 'Escolhe por quanto tempo.' };
  const report = await db.report.findUnique({ where: { id: p.data.reportId } });
  if (!report) return { ok: false, error: 'Denúncia não encontrada.' };
  if (report.resolvedAt) return { ok: false, error: 'Esta denúncia já foi tratada.' };
  const author = await authorOf(report.target, report.targetId);
  const content = report.target !== 'USER' ? report.target : null;
  const now = new Date();
  if (content && (d === 'hide' || d === 'warn' || d === 'suspend')) await setHidden(content, report.targetId, true);
  if (d === 'hide' && !content) return { ok: false, error: 'Um perfil não se esconde: avisa ou suspende.' };

  let until: Date | null = null;
  if (author) {
    const user = await db.user.findUnique({ where: { id: author }, select: { locale: true, communitySuspendedAt: true, communitySuspendedUntil: true } });
    if (d === 'suspend' && user) {
      until = suspensionEnd(length!, now);
      await db.user.update({ where: { id: author }, data: { communitySuspendedAt: now, communitySuspendedUntil: until, communitySuspendReason: rule } });
      await pushToUser(author, { ...moderationSuspendNotification(user.locale), tag: 'moderation' }).catch(() => 0);
    }
    if (d === 'warn' && user) await pushToUser(author, { ...moderationWarnNotification(user.locale, rule!), tag: 'moderation' }).catch(() => 0);
    const kind = d === 'dismiss' ? 'DISMISS' : d === 'hide' ? 'HIDE' : d === 'warn' ? 'HIDE_WARN' : d === 'suspend' ? 'SUSPEND' : 'CONTACT';
    await db.moderationAction.create({ data: { userId: author, adminId, kind, rule: rule ?? null, target: report.target, targetId: report.targetId, until } });
  }
  await db.report.updateMany({ where: { target: report.target, targetId: report.targetId, resolvedAt: null }, data: { resolvedAt: now } });
  await logAdmin(adminId, `report.${d === 'warn' ? 'warn' : d}`, {
    targetUserId: author,
    after: { alvo: report.target, motivo: report.reason, regra: rule ?? null, ...(d === 'suspend' && { ate: until ? until.toISOString().slice(0, 10) : 'sem fim' }) },
  });
  revalidatePath('/admin/reports');
  revalidatePath('/admin', 'layout');
  return { ok: true };
}

/** R85 — Levantar a suspensão da comunidade antes do fim. */
export async function liftSuspension(id: string): Promise<AdminResult> {
  const { userId: adminId } = await requireAdmin();
  if (!userId.safeParse(id).success) return { ok: false, error: 'Dados inválidos.' };
  const u = await db.user.findUnique({ where: { id }, select: { communitySuspendedUntil: true, communitySuspendedAt: true } });
  if (!u?.communitySuspendedAt) return { ok: false, error: 'Esta pessoa não está suspensa.' };
  await db.user.update({ where: { id }, data: { communitySuspendedAt: null, communitySuspendedUntil: null, communitySuspendReason: null } });
  await db.moderationAction.create({ data: { userId: id, adminId, kind: 'UNSUSPEND' } });
  await logAdmin(adminId, 'report.unsuspend', { targetUserId: id, before: { ate: u.communitySuspendedUntil?.toISOString().slice(0, 10) ?? 'sem fim' } });
  revalidatePath(`/admin/users/${id}`);
  return { ok: true };
}

/** Anúncio do ranking semanal por push a todos os que estão no ranking e têm notificações (enviar uma vez). */
export async function sendRankingAnnouncement(): Promise<{ ok: true; people: number; sent: number } | { ok: false; error: string }> {
  const { userId: adminId } = await requireAdmin();
  const r = await announceRanking();
  await logAdmin(adminId, 'broadcast.ranking', { after: { pessoas: r.people, enviados: r.sent } });
  return { ok: true, ...r };
}

/** Aviso geral «voltámos» por push a todas as pessoas com notificações (não repete dentro de 12 h). */
export async function sendAppBackAnnouncement(): Promise<{ ok: true; people: number; sent: number } | { ok: false; error: string }> {
  const { userId: adminId } = await requireAdmin();
  const r = await announceAppBack();
  if (r.ok) await logAdmin(adminId, 'broadcast.app-back', { after: { pessoas: r.people, enviados: r.sent } });
  return r;
}

/** Anúncio único «ganhámos uma cara nova» (1.2) por push a todas as pessoas com notificações. */
export async function sendNewLookAnnouncement(): Promise<{ ok: true; people: number; sent: number } | { ok: false; error: string }> {
  const { userId: adminId } = await requireAdmin();
  const r = await announceNewLook();
  if (r.ok) await logAdmin(adminId, 'broadcast.new-look', { after: { pessoas: r.people, enviados: r.sent } });
  return r;
}

// ─── Nova palavra-passe sem email (R44) ───────────────────────────────────────────────────────────

const requestId = z.string().min(1).max(40);

/**
 * Gera um link de recuperação de uso único (24 h) para o pedido e dá-o como tratado. Devolve o link e a mensagem
 * pronta na língua da pessoa, para o admin enviar por onde a conhecer; o link nunca fica guardado em claro.
 */
export async function createManualResetLink(
  id: string,
): Promise<{ ok: true; url: string; message: string; email: string; contact: string | null; push: boolean } | { ok: false; error: string }> {
  const { userId: adminId } = await requireAdmin();
  if (!requestId.safeParse(id).success) return { ok: false, error: 'Pedido inválido.' };
  const r = await db.passwordResetRequest.findUnique({ where: { id }, select: { userId: true, contact: true, user: { select: { email: true, name: true, locale: true, isBot: true } } } });
  if (!r || r.user.isBot) return { ok: false, error: 'Pedido não encontrado.' };
  const url = accountLinks.reset(await createAuthToken(r.userId, 'PASSWORD_RESET', undefined, MANUAL_RESET_TTL));
  // O contacto só servia para este envio: sai já da base de dados (o admin ainda o vê neste ecrã).
  await db.passwordResetRequest.updateMany({ where: { userId: r.userId, resolvedAt: null }, data: { resolvedAt: new Date(), contact: null } });
  await logAdmin(adminId, 'password.link', { targetUserId: r.userId });
  const push = (await db.pushSubscription.count({ where: { userId: r.userId } })) > 0;
  // Sem revalidar a página: o link só existe neste ecrã e desapareceria com a lista atualizada.
  return { ok: true, url, message: passwordResetMessage(r.user.locale, r.user.name, url), email: r.user.email, contact: r.contact, push };
}

/** Envia o link acabado de gerar por push aos dispositivos da pessoa (se tiver notificações). */
export async function pushManualResetLink(id: string, url: string): Promise<{ ok: true; sent: number } | { ok: false; error: string }> {
  const { userId: adminId } = await requireAdmin();
  if (!requestId.safeParse(id).success || !url.startsWith(`${appUrl()}/reset-password?token=`) || url.length > 300) return { ok: false, error: 'Dados inválidos.' };
  const r = await db.passwordResetRequest.findUnique({ where: { id }, select: { userId: true, user: { select: { locale: true } } } });
  if (!r) return { ok: false, error: 'Pedido não encontrado.' };
  const sent = await pushToUser(r.userId, { ...passwordResetNotification(r.user.locale, url), tag: 'password-reset' }).catch(() => 0);
  await logAdmin(adminId, 'password.push', { targetUserId: r.userId, after: { dispositivos: sent } });
  return sent > 0 ? { ok: true, sent } : { ok: false, error: 'Nenhum dispositivo recebeu: envia o link por outra via.' };
}

/** Recuperação por email ou por pedido ao admin (R45). */
export async function setResetMode(mode: 'manual' | 'email'): Promise<AdminResult> {
  const { userId: adminId } = await requireAdmin();
  if (mode !== 'manual' && mode !== 'email') return { ok: false, error: 'Modo inválido.' };
  await db.appSetting.upsert({ where: { key: RESET_MODE_KEY }, create: { key: RESET_MODE_KEY, value: { mode } }, update: { value: { mode } } });
  await logAdmin(adminId, 'password.mode', { after: { modo: mode } });
  revalidatePath('/admin/passwords');
  return { ok: true };
}

/** Email de teste para o próprio admin, pelo Resend: devolve o erro exacto, se o houver. */
export async function sendTestEmail(): Promise<{ ok: true; to: string } | { ok: false; error: string }> {
  const { userId: adminId } = await requireAdmin();
  const to = (await auth())?.user?.email;
  if (!to) return { ok: false, error: 'Sem email na sessão.' };
  const r = await sendEmail({ to, subject: 'FitnessClub — teste de email', react: createElement('p', null, 'Se recebeste isto, o Resend está a entregar emails.'), tag: 'feedback' });
  await logAdmin(adminId, 'email.test', { after: { ok: r.ok } });
  return r.ok ? { ok: true, to } : { ok: false, error: r.error ?? 'Falhou sem mensagem.' };
}

/** Ignorar um pedido (ex.: não reconheces a pessoa). */
export async function dismissManualReset(id: string): Promise<AdminResult> {
  const { userId: adminId } = await requireAdmin();
  if (!requestId.safeParse(id).success) return { ok: false, error: 'Pedido inválido.' };
  const req = await db.passwordResetRequest.findUnique({ where: { id }, select: { userId: true } });
  await db.passwordResetRequest.updateMany({ where: { id, resolvedAt: null }, data: { resolvedAt: new Date(), contact: null } });
  await logAdmin(adminId, 'password.dismiss', { targetUserId: req?.userId ?? null });
  revalidatePath('/admin/passwords');
  return { ok: true };
}

/** Fecha as últimas 4 semanas do ranking que ficaram por fechar (idempotente) e avisa os vencedores da mais recente. */
export async function catchUpRankingWeeks(): Promise<{ ok: true; weeks: string[]; results: number; sent: number } | { ok: false; error: string }> {
  const { userId: adminId } = await requireAdmin();
  const r = await catchUpLeagueWeeks(4);
  await logAdmin(adminId, 'ranking.catchup', { after: { semanas: r.weeks.length, resultados: r.results } });
  revalidatePath('/achievements');
  return { ok: true, ...r };
}

/** Convite para alguém se tornar coach (R37): cria o link (um por pessoa, usado uma vez). */
export async function createCoachSignupLink(note: string, name = ''): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const { userId } = await requireAdmin();
  const p = z.string().trim().max(80).safeParse(note);
  if (!p.success) return { ok: false, error: 'Nota demasiado longa.' };
  const n = z.string().trim().max(40).safeParse(name);
  if (!n.success) return { ok: false, error: 'Nome demasiado longo (máximo 40).' };
  const token = await createSignupInvite(userId, p.data || null, n.data || null);
  await logAdmin(userId, 'coach-invite.create', { after: { nome: n.data || null } });
  revalidatePath('/admin/coaches');
  return { ok: true, url: `${appUrl()}/coach-join/${token}` };
}

/** Revoga um convite para coach ainda por usar. */
export async function revokeCoachSignupLink(id: string): Promise<AdminResult> {
  const { userId: adminId } = await requireAdmin();
  if (!z.string().min(1).max(40).safeParse(id).success) return { ok: false, error: 'Convite inválido.' };
  await db.coachSignupInvite.updateMany({ where: { id, usedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
  await logAdmin(adminId, 'coach-invite.revoke', { after: { convite: id } });
  revalidatePath('/admin/coaches');
  return { ok: true };
}

/**
 * Apagar uma conta (Admin › Utilizadores): a mesma remoção em cascata do «Apagar conta» da pessoa, e o email fica
 * livre para um registo novo. Confirma-se escrevendo o email; nunca a própria conta do admin nem um bot (os bots
 * apagam-se em Admin › Bots). Sem email de despedida.
 */
export async function adminDeleteUser(userId: string, confirmEmail: string): Promise<AdminResult> {
  const { userId: adminId } = await requireAdmin();
  const p = z.object({ userId: z.string().min(1).max(40), confirmEmail: z.string().trim().toLowerCase().max(320) }).safeParse({ userId, confirmEmail });
  if (!p.success) return { ok: false, error: 'Dados inválidos.' };
  if (p.data.userId === adminId) return { ok: false, error: 'Não podes apagar a tua própria conta aqui.' };
  const user = await db.user.findUnique({ where: { id: p.data.userId }, select: { email: true, isBot: true, name: true } });
  if (!user) return { ok: false, error: 'Conta não encontrada.' };
  if (user.isBot) return { ok: false, error: 'Os bots apagam-se em Admin › Bots.' };
  if (user.email.toLowerCase() !== p.data.confirmEmail) return { ok: false, error: 'O email escrito não coincide.' };
  await setAutoTrain(p.data.userId, false).catch(() => false); // sai da lista das contas de teste
  await removeUserAccount(p.data.userId);
  // Sem o email: fica só o nome que a conta tinha.
  await logAdmin(adminId, 'user.delete', { targetUserId: p.data.userId, targetLabel: user.name });
  revalidatePath('/admin/users');
  return { ok: true };
}

// ─── Bots (contas de demonstração) ───────────────────────────────────────────────────────────────

export type BotAction = 'create' | 'run' | 'hide' | 'show' | 'delete';

/** Criar, rodar o dia agora, ocultar, mostrar ou apagar os bots. Devolve uma frase para o admin. */
export async function botAction(action: BotAction): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const { userId: adminId } = await requireAdmin();
  const a = z.enum(['create', 'run', 'hide', 'show', 'delete']).safeParse(action);
  if (!a.success) return { ok: false, error: 'Acção inválida.' };
  let message: string;
  if (a.data === 'create') message = `${await createBots()} bot(s) criado(s) com histórico.`;
  else if (a.data === 'run') {
    const r = await runBotsDay();
    message = `Hoje: ${r.trained} treino(s), ${r.posted} publicação(ões).`;
  } else if (a.data === 'hide') {
    await setBotsVisible(false);
    message = 'Bots ocultos: saíram do feed, perfis, pesquisa e ranking, e deixaram de treinar.';
  } else if (a.data === 'show') {
    await setBotsVisible(true);
    message = 'Bots visíveis outra vez.';
  } else message = `${await deleteBots()} bot(s) apagado(s), com treinos e publicações.`;
  await logAdmin(adminId, 'bots.action', { after: { acao: a.data } });
  revalidatePath('/', 'layout');
  return { ok: true, message };
}

/** Contas de teste com treinos automáticos: marcar pelo email, desmarcar, ou treinar todas já. */
export async function autoTrainAction(
  action: 'add' | 'remove' | 'run',
  target = '',
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const { userId: adminId } = await requireAdmin();
  const a = z.enum(['add', 'remove', 'run']).safeParse(action);
  if (!a.success) return { ok: false, error: 'Acção inválida.' };
  let message: string;
  if (a.data === 'run') {
    const r = await runAutoTrainDay(true);
    message = `${r.trained} treino(s) gravado(s)${r.skipped ? `, ${r.skipped} conta(s) sem programa com exercícios` : ''}.`;
  } else if (a.data === 'add') {
    const email = z.string().trim().toLowerCase().email().safeParse(target);
    if (!email.success) return { ok: false, error: 'Email inválido.' };
    const user = await db.user.findUnique({ where: { email: email.data }, select: { id: true } });
    if (!user || !(await setAutoTrain(user.id, true))) return { ok: false, error: 'Não há conta (que não seja bot) com esse email.' };
    message = 'Conta marcada: passa a treinar sozinha no job diário.';
  } else {
    const id = z.string().min(1).max(40).safeParse(target);
    if (!id.success) return { ok: false, error: 'Conta inválida.' };
    await setAutoTrain(id.data, false);
    message = 'Conta desmarcada: deixa de treinar sozinha (os treinos feitos ficam).';
  }
  await logAdmin(adminId, 'autotrain.action', { after: { acao: a.data } });
  revalidatePath('/admin/bots');
  return { ok: true, message };
}

// ─── IA de uma pessoa ────────────────────────────────────────────────────────────────────────────

/** Repor as tentativas de programa com IA (o limite volta a zero) ou gerar de novo com as respostas do último pedido. */
export async function aiUserAction(id: string, action: 'reset' | 'retry'): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const { userId: adminId } = await requireAdmin();
  const p = z.object({ id: userId, action: z.enum(['reset', 'retry']) }).safeParse({ id, action });
  if (!p.success) return { ok: false, error: 'Dados inválidos.' };
  await logAdmin(adminId, 'ai.user', { targetUserId: p.data.id, after: { acao: p.data.action === 'reset' ? 'repor tentativas' : 'gerar de novo' } });
  if (p.data.action === 'reset') {
    await db.user.update({ where: { id: p.data.id }, data: { aiQuotaResetAt: new Date() } });
    revalidatePath(`/admin/users/${p.data.id}`);
    return { ok: true, message: 'Tentativas repostas: já pode pedir outra vez.' };
  }
  const r = await adminRetryProgram(p.data.id);
  revalidatePath(`/admin/users/${p.data.id}`);
  return r.ok ? { ok: true, message: 'Pedido enviado. Quando ficar pronto, ela recebe o aviso e vê-o em Treinos.' } : r;
}


/**
 * R34, para testes: apaga os treinos de hoje (no fuso da pessoa, com as séries, comentários e parabéns) e os lembretes
 * do coach de hoje, para voltar a testar o lembrete «bora treinar» e o resto do dia como se nada tivesse sido feito.
 */
export async function resetTodayForTests(id: string): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const { userId: adminId } = await requireAdmin();
  if (!userId.safeParse(id).success) return { ok: false, error: 'Dados inválidos.' };
  const u = await db.user.findUnique({ where: { id }, select: { timezone: true } });
  if (!u) return { ok: false, error: 'Pessoa não encontrada.' };
  const today = toDbDate(todayInTz(u.timezone));
  const [sessions, reminders] = await db.$transaction([
    db.fitnessSession.deleteMany({ where: { userId: id, date: today } }),
    db.coachReminder.deleteMany({ where: { studentId: id, date: today } }),
  ]);
  await logAdmin(adminId, 'today.reset', { targetUserId: id, after: { treinos: sessions.count, lembretes: reminders.count } });
  revalidatePath(`/admin/users/${id}`);
  return { ok: true, message: `Apagados ${sessions.count} treino(s) e ${reminders.count} lembrete(s) de hoje.` };
}

/** Configuração do app pelo formulário do admin: valida cada campo e guarda só o que difere dos valores por omissão. */
export async function saveAppConfig(input: Record<string, number | boolean>): Promise<AdminResult> {
  const { userId: adminId } = await requireAdmin();
  const p = z.record(z.string().max(80), z.union([z.number(), z.boolean()])).safeParse(input);
  if (!p.success || Object.keys(p.data).length > 200) return { ok: false, error: 'Dados inválidos.' };
  const current = await db.appSetting.findUnique({ where: { key: CONFIG_KEY } });
  const res = configFromForm(p.data, current?.value ?? null);
  if (!res.value) return { ok: false, error: res.error };
  const value = res.value as Prisma.InputJsonValue;
  await db.appSetting.upsert({ where: { key: CONFIG_KEY }, create: { key: CONFIG_KEY, value }, update: { value } });
  await logAdmin(adminId, 'config.save', { before: (current?.value as Record<string, unknown> | null) ?? {}, after: res.value as Record<string, unknown> });
  revalidateTag(CONFIG_TAG);
  revalidatePath('/admin', 'layout');
  return { ok: true };
}

// ─── Módulo Coach ─────────────────────────────────────────────────────────────────────────────────

/** Verificar ou recusar (com motivo) um coach; avisa por push. */
export async function reviewCoach(id: string, decision: 'VERIFIED' | 'REJECTED', reason: string | null): Promise<AdminResult> {
  const { userId: adminId } = await requireAdmin();
  const p = z
    .object({ userId, decision: z.enum(['VERIFIED', 'REJECTED']), reason: z.string().trim().max(300).nullable() })
    .safeParse({ userId: id, decision, reason });
  if (!p.success || (p.data.decision === 'REJECTED' && !p.data.reason)) return { ok: false, error: 'Indica o motivo da recusa.' };
  const { count } = await db.coachProfile.updateMany({
    where: { userId: p.data.userId },
    data: { status: p.data.decision, rejectReason: p.data.decision === 'REJECTED' ? p.data.reason : null, reviewedAt: new Date() },
  });
  if (!count) return { ok: false, error: 'Perfil de coach não encontrado.' };
  await logAdmin(adminId, 'coach.review', { targetUserId: p.data.userId, after: { estado: p.data.decision } });
  await notifyCoach(p.data.userId, p.data.decision === 'VERIFIED' ? 'verified' : 'rejected', '/settings/coach', { reason: p.data.reason ?? '' });
  revalidatePath('/admin/coaches');
  return { ok: true };
}

/** Vagas de alunos do coach (plano). */
export async function setCoachSeats(id: string, seats: number): Promise<AdminResult> {
  const { userId: adminId } = await requireAdmin();
  const p = z.object({ userId, seats: z.number().int().min(0).max(500) }).safeParse({ userId: id, seats });
  if (!p.success) return { ok: false, error: 'Número de vagas inválido.' };
  const prev = await db.coachProfile.findUnique({ where: { userId: p.data.userId }, select: { seats: true } });
  await db.coachProfile.updateMany({ where: { userId: p.data.userId }, data: { seats: p.data.seats } });
  await logAdmin(adminId, 'coach.seats', { targetUserId: p.data.userId, before: { seats: prev?.seats ?? null }, after: { seats: p.data.seats } });
  revalidatePath('/admin/coaches');
  return { ok: true };
}

/** Coach beta (com o módulo em Beta, só coaches beta e os alunos deles o veem). */
export async function setCoachBeta(id: string, beta: boolean): Promise<AdminResult> {
  const { userId: adminId } = await requireAdmin();
  const p = z.object({ userId, beta: z.boolean() }).safeParse({ userId: id, beta });
  if (!p.success) return { ok: false, error: 'Dados inválidos.' };
  const prev = await db.coachProfile.findUnique({ where: { userId: p.data.userId }, select: { beta: true } });
  await db.coachProfile.updateMany({ where: { userId: p.data.userId }, data: { beta: p.data.beta } });
  await logAdmin(adminId, 'coach.beta', { targetUserId: p.data.userId, before: { beta: prev?.beta ?? null }, after: { beta: p.data.beta } });
  revalidatePath('/admin/coaches');
  return { ok: true };
}

/** Coach pago (plano à mão, sem pagamentos): desbloqueia a galeria de fotos do perfil. */
export async function setCoachPaid(id: string, paid: boolean): Promise<AdminResult> {
  const { userId: adminId } = await requireAdmin();
  const p = z.object({ userId, paid: z.boolean() }).safeParse({ userId: id, paid });
  if (!p.success) return { ok: false, error: 'Dados inválidos.' };
  const prev = await db.coachProfile.findUnique({ where: { userId: p.data.userId }, select: { paid: true } });
  await db.coachProfile.updateMany({ where: { userId: p.data.userId }, data: { paid: p.data.paid, ...(p.data.paid && { paidRequestedAt: null }) } });
  await logAdmin(adminId, 'coach.paid', { targetUserId: p.data.userId, before: { paid: prev?.paid ?? null }, after: { paid: p.data.paid } });
  revalidatePath('/admin/coaches');
  return { ok: true };
}

/**
 * Pedido de plano pago feito no Hoje do coach (R67). Ativar: plano pago de coach e, se a conta estiver no Grátis, o
 * Premium (os treinos da própria pessoa); avisa o coach. Recusar só limpa o pedido, que pode voltar a ser feito.
 */
export async function resolveCoachPlanRequest(id: string, activate: boolean): Promise<AdminResult> {
  const { userId: adminId } = await requireAdmin();
  const p = z.object({ userId, activate: z.boolean() }).safeParse({ userId: id, activate });
  if (!p.success) return { ok: false, error: 'Dados inválidos.' };
  const profile = await db.coachProfile.findUnique({ where: { userId: p.data.userId }, select: { paidRequestedAt: true, user: { select: { plan: true } } } });
  if (!profile?.paidRequestedAt) return { ok: false, error: 'Este pedido já foi tratado.' };
  if (p.data.activate && profile.user.plan === 'FREE') {
    const r = await setUserPlan(p.data.userId, 'PREMIUM', 'MANUAL', null);
    if (!r.ok) return r;
  }
  await db.coachProfile.update({ where: { userId: p.data.userId }, data: { paidRequestedAt: null, ...(p.data.activate && { paid: true }) } });
  await logAdmin(adminId, 'coach.plan-request', { targetUserId: p.data.userId, after: { ativado: p.data.activate } });
  if (p.data.activate) await notifyCoach(p.data.userId, 'planActive', '/coach');
  revalidatePath('/admin/coaches');
  revalidatePath('/coach');
  return { ok: true };
}

/** Plano avançado do coach (à mão): comentário de treino pela IA. */
export async function setCoachPro(id: string, pro: boolean): Promise<AdminResult> {
  const { userId: adminId } = await requireAdmin();
  const p = z.object({ userId, pro: z.boolean() }).safeParse({ userId: id, pro });
  if (!p.success) return { ok: false, error: 'Dados inválidos.' };
  const prev = await db.coachProfile.findUnique({ where: { userId: p.data.userId }, select: { pro: true } });
  await db.coachProfile.updateMany({ where: { userId: p.data.userId }, data: { pro: p.data.pro } });
  await logAdmin(adminId, 'coach.pro', { targetUserId: p.data.userId, before: { pro: prev?.pro ?? null }, after: { pro: p.data.pro } });
  revalidatePath('/admin/coaches');
  return { ok: true };
}

/** Acrescentar um coach pelo email (fica pendente e beta; o admin pode verificar logo, mesmo sem documento). */
export async function addCoachByEmail(email: string): Promise<AdminResult> {
  const { userId: adminId } = await requireAdmin();
  const p = z.string().trim().toLowerCase().email().safeParse(email);
  if (!p.success) return { ok: false, error: 'Email inválido.' };
  const user = await db.user.findUnique({ where: { email: p.data }, select: { id: true, coachProfile: { select: { userId: true } } } });
  if (!user) return { ok: false, error: 'Não há conta com esse email.' };
  const cfg = await getConfig();
  // Coaches convidados pelo admin começam com o plano pago de coach e o Premium da conta (R68); o admin pode tirar cada um.
  await db.$transaction(async (tx) => {
    await tx.coachProfile.upsert({ where: { userId: user.id }, create: { userId: user.id, beta: true, paid: true, seats: cfg.coach.defaultSeats }, update: { beta: true } });
    if (!user.coachProfile) await grantInvitedPremium(tx, user.id);
  });
  await logAdmin(adminId, 'coach.add', { targetUserId: user.id });
  revalidatePath('/admin/coaches');
  return { ok: true };
}

/** Pedidos de funcionalidade: mudar o estado (novo, planeado, feito, recusado). R85: ao marcar «Feito», pode avisar quem pediu. */
export async function setFeatureRequestStatus(id: string, status: 'NEW' | 'PLANNED' | 'DONE' | 'DECLINED', notify = false): Promise<AdminResult> {
  const { userId: adminId } = await requireAdmin();
  const p = z.object({ id: z.string().min(1).max(40), status: z.enum(['NEW', 'PLANNED', 'DONE', 'DECLINED']), notify: z.boolean() }).safeParse({ id, status, notify });
  if (!p.success) return { ok: false, error: 'Dados inválidos.' };
  const before = await db.featureRequest.findUnique({ where: { id: p.data.id }, select: { status: true, userId: true, text: true, user: { select: { locale: true } } } });
  if (!before) return { ok: false, error: 'Ideia não encontrada.' };
  await db.featureRequest.update({ where: { id: p.data.id }, data: { status: p.data.status } });
  let sent = 0;
  if (p.data.status === 'DONE' && p.data.notify) sent = await pushToUser(before.userId, { ...ideaDoneNotification(before.user.locale, before.text), tag: `idea-${p.data.id}` }).catch(() => 0);
  await logAdmin(adminId, 'idea.status', { targetUserId: before.userId, before: { estado: before.status }, after: { estado: p.data.status, ...(p.data.notify && { avisada: sent > 0 }) } });
  revalidatePath('/admin/requests');
  return { ok: true };
}

// ─── R85: escrever um aviso ──────────────────────────────────────────────────────────────────────

const textPair = z.object({ title: z.string().trim().min(1).max(TITLE_MAX), body: z.string().trim().min(1).max(BODY_MAX) });
const broadcastSchema = z.object({
  key: z.string().regex(/^[a-zA-Z0-9_-]{8,64}$/),
  content: z.object({ 'pt-PT': textPair, 'pt-BR': textPair, en: textPair }),
  audience: z.enum(AUDIENCES),
  page: z.enum(BROADCAST_PAGES.map((p) => p.key) as [string, ...string[]]),
  scheduledAt: z.string().datetime().nullable(),
});
export type BroadcastInput = z.infer<typeof broadcastSchema>;

/** Quantas pessoas recebem (contas sem bots, com notificações ligadas, no público escolhido). */
export async function broadcastAudience(audience: string): Promise<{ ok: true; people: number } | { ok: false; error: string }> {
  await requireAdmin();
  const a = z.enum(AUDIENCES).safeParse(audience);
  if (!a.success) return { ok: false, error: 'Público inválido.' };
  return { ok: true, people: await audienceCount(a.data) };
}

/**
 * Teste para mim com o texto exato: guarda o rascunho (pela chave do formulário) e a impressão digital do texto, e envia
 * aos meus dispositivos na minha língua. Só conta como testado se chegou a pelo menos um dispositivo.
 */
export async function testBroadcast(input: BroadcastInput): Promise<{ ok: true; sent: number } | { ok: false; error: string }> {
  const { userId: adminId } = await requireAdmin();
  const p = broadcastSchema.safeParse(input);
  if (!p.success) return { ok: false, error: `Título até ${TITLE_MAX} e texto até ${BODY_MAX} caracteres, nas três línguas.` };
  const existing = await db.adminBroadcast.findUnique({ where: { key: p.data.key }, select: { status: true } });
  if (existing && existing.status !== 'DRAFT') return { ok: false, error: 'Este aviso já saiu ou está marcado. Começa um novo.' };
  const content = p.data.content as BroadcastContent;
  const me = await db.user.findUnique({ where: { id: adminId }, select: { locale: true } });
  const c = content[localeOf(me?.locale ?? 'PT_PT')];
  const url = BROADCAST_PAGES.find((x) => x.key === p.data.page)!.path;
  const sent = await pushToUser(adminId, { title: c.title, body: c.body, url, tag: `broadcast-test-${p.data.key}` }).catch(() => 0);
  const hash = broadcastHash(content, p.data.page);
  const data = { content: content as unknown as Prisma.InputJsonValue, audience: p.data.audience, page: p.data.page, ...(sent > 0 && { testedHash: hash, testedAt: new Date() }) };
  await db.adminBroadcast.upsert({ where: { key: p.data.key }, create: { key: p.data.key, createdById: adminId, ...data }, update: data });
  await logAdmin(adminId, 'broadcast.test', { after: { publico: p.data.audience, pagina: p.data.page, chegou: sent > 0 } });
  return sent > 0 ? { ok: true, sent } : { ok: false, error: 'O teste não chegou a nenhum dispositivo teu. Liga as notificações neste telemóvel e tenta outra vez.' };
}

/**
 * Enviar a todos (ou marcar): só com o texto exato do último teste; confirma o número de pessoas; nunca dois envios
 * pelo mesmo formulário; e pelo menos 12 h depois (ou antes) de outro aviso enviado ou marcado.
 */
export async function sendBroadcast(input: BroadcastInput): Promise<{ ok: true; people: number; sent: number; scheduled: boolean } | { ok: false; error: string }> {
  const { userId: adminId } = await requireAdmin();
  const p = broadcastSchema.safeParse(input);
  if (!p.success) return { ok: false, error: 'Dados inválidos.' };
  const b = await db.adminBroadcast.findUnique({ where: { key: p.data.key } });
  if (!b) return { ok: false, error: 'Faz primeiro um teste para ti.' };
  if (b.status !== 'DRAFT') return { ok: false, error: 'Este aviso já foi enviado ou marcado.' };
  const content = p.data.content as BroadcastContent;
  if (!b.testedHash || b.testedHash !== broadcastHash(content, p.data.page)) return { ok: false, error: 'O texto mudou desde o último teste: faz outro teste para ti.' };
  const now = new Date();
  const at = p.data.scheduledAt ? new Date(p.data.scheduledAt) : now;
  if (p.data.scheduledAt && (at.getTime() < now.getTime() + 5 * 60_000 || at.getTime() > now.getTime() + 30 * 86_400_000)) return { ok: false, error: 'Marca para daqui a pelo menos 5 minutos e no máximo 30 dias.' };
  const others = await db.adminBroadcast.findMany({ where: { id: { not: b.id }, OR: [{ status: { in: ['SENT', 'SENDING'] } }, { status: 'SCHEDULED' }] }, select: { sentAt: true, scheduledAt: true } });
  const close = gapProblem(at, others.map((o) => o.sentAt ?? o.scheduledAt).filter((d): d is Date => !!d), BROADCAST_GAP_MS);
  if (close) return { ok: false, error: `Há outro aviso ${close <= now ? 'enviado' : 'marcado'} (${whenLabel(close, now)}). Entre dois avisos têm de passar 12 horas.` };
  const data = { content: content as unknown as Prisma.InputJsonValue, audience: p.data.audience, page: p.data.page };
  if (p.data.scheduledAt) {
    const { count } = await db.adminBroadcast.updateMany({ where: { id: b.id, status: 'DRAFT' }, data: { ...data, status: 'SCHEDULED', scheduledAt: at } });
    if (!count) return { ok: false, error: 'Este aviso já foi enviado ou marcado.' };
    await logAdmin(adminId, 'broadcast.schedule', { after: { publico: p.data.audience, pagina: p.data.page, quando: at.toISOString() } });
    revalidatePath('/admin/push');
    return { ok: true, people: await audienceCount(p.data.audience), sent: 0, scheduled: true };
  }
  // Toque duplo: só o primeiro passa de DRAFT a SENDING.
  const { count } = await db.adminBroadcast.updateMany({ where: { id: b.id, status: 'DRAFT' }, data: { ...data, status: 'SENDING' } });
  if (!count) return { ok: false, error: 'Este aviso já foi enviado.' };
  const r = await deliverBroadcast(b.id, now);
  await logAdmin(adminId, 'broadcast.send', { after: { publico: p.data.audience, pagina: p.data.page, pessoas: r.people, enviados: r.sent } });
  revalidatePath('/admin/push');
  return { ok: true, ...r, scheduled: false };
}

/** Cancelar um aviso marcado (antes da hora). */
export async function cancelBroadcast(id: string): Promise<AdminResult> {
  const { userId: adminId } = await requireAdmin();
  if (!z.string().min(1).max(40).safeParse(id).success) return { ok: false, error: 'Dados inválidos.' };
  const { count } = await db.adminBroadcast.updateMany({ where: { id, status: 'SCHEDULED' }, data: { status: 'CANCELLED' } });
  if (!count) return { ok: false, error: 'Este aviso já não está marcado.' };
  await logAdmin(adminId, 'broadcast.cancel', { after: { aviso: id } });
  revalidatePath('/admin/push');
  return { ok: true };
}
