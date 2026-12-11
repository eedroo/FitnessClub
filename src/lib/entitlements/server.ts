import 'server-only';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { buildEntitlements, type Entitlements } from './entitlements';
import type { ProGrantSource } from '@prisma/client';
import { FEATURES, isFeatureKey, type FeatureKey } from './features';
import { activeProSources } from './pro';

/**
 * Direitos da pessoa, lidos da base em cada pedido (nunca do JWT): uma mudança de plano tem efeito logo.
 * `cache()` evita repetir as consultas no mesmo render.
 */
export interface UserEntitlements extends Entitlements {
  proSources: ProGrantSource[]; // de onde vem o Pro (vazio = grátis)
  offered: Record<FeatureKey, boolean>; // o recurso aparece (mesmo bloqueado)? HIDDEN sem excepção = não aparece de todo
}

export const getEntitlements = cache(async (userId: string): Promise<UserEntitlements> => {
  const [grants, link, flags, overrides] = await Promise.all([
    db.proGrant.findMany({ where: { userId, revokedAt: null }, select: { source: true, startsAt: true, endsAt: true, revokedAt: true } }),
    db.coachLink.findFirst({ where: { studentId: userId, status: 'ACTIVE', consentAt: { not: null } }, select: { id: true } }),
    db.featureFlag.findMany({ select: { key: true, rollout: true } }),
    db.featureOverride.findMany({ where: { userId }, select: { key: true, enabled: true } }),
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
  return { ...ent, proSources: sources, offered };
});

/** A verificação que conta (páginas e actions premium): sem direito → `notFound()`. */
export async function requireFeature(userId: string, key: FeatureKey): Promise<void> {
  const ent = await getEntitlements(userId);
  if (!ent.features[key]) notFound();
}
