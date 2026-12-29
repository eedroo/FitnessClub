import 'server-only';
import { db } from '@/lib/db';
import { isSuspended } from './rules';

/** Verificação no servidor, em todas as ações da comunidade: a pessoa está suspensa? */
export async function communitySuspended(userId: string, now = new Date()): Promise<boolean> {
  const u = await db.user.findUnique({ where: { id: userId }, select: { communitySuspendedAt: true, communitySuspendedUntil: true } });
  return !!u && isSuspended(u, now);
}

/** O que a pessoa vê: a suspensão em vigor (porquê e até quando) e os avisos de conteúdo escondido ainda por ver. */
export async function moderationStatus(userId: string, now = new Date()) {
  const [u, warnings] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { communitySuspendedAt: true, communitySuspendedUntil: true, communitySuspendReason: true, timezone: true } }),
    db.moderationAction.findMany({ where: { userId, kind: 'HIDE_WARN', seenAt: null }, orderBy: { createdAt: 'desc' }, take: 3, select: { id: true, rule: true, target: true } }),
  ]);
  const suspended = !!u && isSuspended(u, now);
  return {
    suspended: suspended ? { until: u!.communitySuspendedUntil?.toISOString() ?? null, rule: u!.communitySuspendReason } : null,
    warnings,
    timezone: u?.timezone ?? 'Europe/Lisbon',
  };
}
