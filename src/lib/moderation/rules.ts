/**
 * R85 — Moderação da comunidade (puro). Uma pessoa suspensa continua a treinar, a ver o histórico e a falar com o
 * coach; perde publicar, comentar, gostar, convidar, pedir amizade, dar parabéns e o ranking.
 */

/** Regras que se podem citar ao esconder e avisar ou ao suspender (textos em `moderation.rules.*`). */
export const MODERATION_RULES = ['spam', 'harassment', 'hate', 'nudity', 'violence', 'misinformation', 'other'] as const;
export type ModerationRule = (typeof MODERATION_RULES)[number];
export const isRule = (v: string | null | undefined): v is ModerationRule => !!v && (MODERATION_RULES as readonly string[]).includes(v);

export const SUSPEND_DAYS = { d7: 7, d30: 30, forever: null } as const;
export type SuspendLength = keyof typeof SUSPEND_DAYS;

export interface SuspensionFields {
  communitySuspendedAt: Date | null;
  communitySuspendedUntil: Date | null;
  communitySuspendReason?: string | null;
}

/** Suspensa agora? Sem fim quando há início e não há fim. */
export function isSuspended(u: SuspensionFields, now = new Date()): boolean {
  if (!u.communitySuspendedAt) return false;
  return !u.communitySuspendedUntil || u.communitySuspendedUntil > now;
}

/** Fim da suspensão (null = sem fim). */
export function suspensionEnd(length: SuspendLength, now = new Date()): Date | null {
  const days = SUSPEND_DAYS[length];
  return days == null ? null : new Date(now.getTime() + days * 86_400_000);
}

/** Filtro Prisma de quem não está suspenso (para o ranking e listas da comunidade). */
export function notSuspendedWhere(now = new Date()) {
  return { OR: [{ communitySuspendedAt: null }, { communitySuspendedUntil: { lt: now } }] };
}

/** Denúncia por auto-lesão: primeiro contactar a pessoa com cuidado, não esconder nem suspender. */
export const SELF_HARM = 'self_harm';
