import type { ProGrantSource } from '@prisma/client';

/**
 * Camada única de direitos Pro (Módulo Coach). Quatro fontes: assinatura, vínculo ativo a um coach,
 * vitalício fundador e liberação manual. O vínculo não guarda linha: vale enquanto estiver ACTIVE,
 * por isso o Pro do vínculo termina no mesmo instante em que o vínculo termina. Puro.
 */
export interface GrantRow {
  source: ProGrantSource;
  startsAt: Date;
  endsAt: Date | null;
  revokedAt: Date | null;
}

export function grantActive(g: GrantRow, now: Date): boolean {
  if (g.revokedAt && g.revokedAt.getTime() <= now.getTime()) return false;
  if (g.startsAt.getTime() > now.getTime()) return false;
  return !g.endsAt || g.endsAt.getTime() > now.getTime();
}

/** As fontes que dão Pro agora (sem repetidas, por ordem fixa). */
export function activeProSources(grants: GrantRow[], hasActiveCoachLink: boolean, now: Date): ProGrantSource[] {
  const set = new Set<ProGrantSource>();
  for (const g of grants) if (g.source !== 'COACH_LINK' && grantActive(g, now)) set.add(g.source);
  if (hasActiveCoachLink) set.add('COACH_LINK');
  return (['SUBSCRIPTION', 'COACH_LINK', 'FOUNDER', 'MANUAL'] as const).filter((s) => set.has(s));
}

/** A liberação manual em vigor (para o formulário do admin). */
export function activeManualGrant<T extends GrantRow>(grants: T[], now: Date): T | null {
  return grants.find((g) => g.source === 'MANUAL' && grantActive(g, now)) ?? null;
}
