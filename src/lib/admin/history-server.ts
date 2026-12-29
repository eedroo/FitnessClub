import 'server-only';
import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { HISTORY_KEEP_DAYS, sanitize } from './history';

/**
 * R85 — Deixa uma linha no histórico do admin. Guarda o nome (e o @) da pessoa no momento, nunca o email; os valores
 * passam por `sanitize`. Nunca lança: a ação principal já foi feita.
 */
export async function logAdmin(
  adminId: string,
  action: string,
  opts: { targetUserId?: string | null; targetLabel?: string; before?: unknown; after?: unknown } = {},
): Promise<void> {
  try {
    const ids = [adminId, ...(opts.targetUserId && !opts.targetLabel ? [opts.targetUserId] : [])];
    const users = await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, socialProfile: { select: { handle: true } } } });
    const label = (id: string) => {
      const u = users.find((x) => x.id === id);
      return u ? `${u.name}${u.socialProfile?.handle ? ` (@${u.socialProfile.handle})` : ''}` : null;
    };
    await db.adminAction.create({
      data: {
        adminId,
        adminName: users.find((u) => u.id === adminId)?.name ?? null,
        action,
        targetUserId: opts.targetUserId ?? null,
        targetLabel: opts.targetLabel ?? (opts.targetUserId ? label(opts.targetUserId) : null),
        before: opts.before === undefined ? undefined : (sanitize(opts.before) as Prisma.InputJsonValue),
        after: opts.after === undefined ? undefined : (sanitize(opts.after) as Prisma.InputJsonValue),
      },
    });
  } catch (err) {
    console.warn('[admin] histórico:', err instanceof Error ? err.message : err);
  }
}

/** Apaga o que tem mais de 12 meses (corre na tarefa de hora a hora). */
export async function pruneAdminHistory(now = new Date()): Promise<number> {
  const { count } = await db.adminAction.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - HISTORY_KEEP_DAYS * 86_400_000) } } });
  return count;
}

export const HISTORY_PAGE = 50;

export async function adminHistory(opts: { userId?: string; page?: number } = {}) {
  const page = Math.max(1, opts.page ?? 1);
  const where = opts.userId ? { targetUserId: opts.userId } : {};
  const [rows, total] = await Promise.all([
    db.adminAction.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * HISTORY_PAGE, take: HISTORY_PAGE }),
    db.adminAction.count({ where }),
  ]);
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / HISTORY_PAGE)) };
}
