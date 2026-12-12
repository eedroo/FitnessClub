import 'server-only';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { buildEntitlements, type Entitlements } from './entitlements';
import type { ProGrantSource } from '@prisma/client';
import { FEATURES, isFeatureKey, type FeatureKey } from './features';
import { activeProSources } from './pro';
import { chartFrom, chartMonthsLimit, freeLimitReached, withUserAi, type FreeLimit } from './limits';
import type { DateISO } from '@/lib/dates';
import { getConfig } from '@/lib/config/server';

/**
 * Direitos da pessoa, lidos da base em cada pedido (nunca do JWT): uma mudança de plano tem efeito logo.
 * `cache()` evita repetir as consultas no mesmo render.
 */
export interface UserEntitlements extends Entitlements {
  proSources: ProGrantSource[]; // de onde vem o Pro (vazio = grátis)
  offered: Record<FeatureKey, boolean>; // o recurso aparece (mesmo bloqueado)? HIDDEN sem excepção = não aparece de todo
}

export const getEntitlements = cache(async (userId: string): Promise<UserEntitlements> => {
  const [grants, link, flags, overrides, cfg] = await Promise.all([
    db.proGrant.findMany({ where: { userId, revokedAt: null }, select: { source: true, startsAt: true, endsAt: true, revokedAt: true } }),
    db.coachLink.findFirst({ where: { studentId: userId, status: 'ACTIVE', consentAt: { not: null } }, select: { id: true } }),
    db.featureFlag.findMany({ select: { key: true, rollout: true } }),
    db.featureOverride.findMany({ where: { userId }, select: { key: true, enabled: true } }),
    getConfig(),
  ]);
  // O plano vem da camada de direitos (4 fontes); `User.plan` fica só como espelho para o admin.
  const sources = activeProSources(grants, !!link, new Date());
  const ent = buildEntitlements(
    { plan: sources.length > 0 ? 'PREMIUM' : 'FREE', planExpiresAt: null },
    Object.fromEntries(flags.filter((f) => isFeatureKey(f.key)).map((f) => [f.key, f.rollout])),
    Object.fromEntries(overrides.filter((o) => isFeatureKey(o.key)).map((o) => [o.key, o.enabled])),
    new Date(),
  );
  const rollout = new Map(flags.map((f) => [f.key, f.rollout]));
  const offered = Object.fromEntries(
    (Object.keys(ent.features) as FeatureKey[]).map((k) => [k, ent.features[k] || (rollout.get(k) ?? FEATURES[k].defaultRollout) !== 'HIDDEN']),
  ) as Record<FeatureKey, boolean>;
  // IA dos utilizadores desligada na configuração (`ai.usersEnabled`): some de todo, mesmo no Premium. O coach não usa isto.
  const switched = withUserAi({ features: ent.features, offered }, cfg.ai.usersEnabled);
  return { ...ent, ...switched, proSources: sources };
});

/** A verificação que conta (páginas e actions premium): sem direito → `notFound()`. */
export async function requireFeature(userId: string, key: FeatureKey): Promise<void> {
  const ent = await getEntitlements(userId);
  if (!ent.features[key]) notFound();
}

/**
 * O plano grátis já chegou ao limite para criar mais um programa, treino (num programa próprio) ou exercício
 * personalizado? Programas do coach e a biblioteca do coach não contam.
 */
export async function freeLimitHit(userId: string, kind: FreeLimit, programId?: string): Promise<boolean> {
  const [ent, cfg] = await Promise.all([getEntitlements(userId), getConfig()]);
  if (!cfg.paywall.enabled || ent.plan !== 'FREE') return false;
  let count = 0;
  if (kind === 'programs') count = await db.fitnessProgram.count({ where: { userId, archivedAt: null, authorId: null, library: false } });
  else if (kind === 'exercises') count = await db.exercise.count({ where: { ownerId: userId, source: 'CUSTOM', archivedAt: null } });
  else {
    const p = programId ? await db.fitnessProgram.findUnique({ where: { id: programId }, select: { userId: true, authorId: true, library: true } }) : null;
    if (!p || p.userId !== userId || p.authorId || p.library) return false;
    count = await db.fitnessWorkout.count({ where: { programId, archivedAt: null } });
  }
  return freeLimitReached(kind, ent.plan, count, cfg.paywall);
}

/** Histórico dos gráficos: no plano grátis (com paywall), só os últimos `freeChartMonths` meses até `today`. */
export async function chartWindow(userId: string, today: DateISO): Promise<{ from: DateISO | null; months: number | null }> {
  const [ent, cfg] = await Promise.all([getEntitlements(userId), getConfig()]);
  const months = chartMonthsLimit(ent.plan, cfg.paywall);
  return { from: months === null ? null : chartFrom(today, months), months };
}
