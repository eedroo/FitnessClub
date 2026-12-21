import type { Plan } from '@prisma/client';
import type { AppConfig } from '@/lib/config/config';
import type { DateISO } from '@/lib/dates';
import { pendingAlive } from '@/lib/ai/queue';

/**
 * Limites do plano grátis e do coach sem plano pago. Puro: contagens e configuração entram como argumentos.
 * Com `paywall.enabled` desligado ninguém é bloqueado (os números continuam visíveis no aviso do plano).
 */
export type FreeLimit = 'programs' | 'workouts' | 'exercises';

export function freeLimitOf(kind: FreeLimit, paywall: AppConfig['paywall']): number {
  return kind === 'programs' ? paywall.freePrograms : kind === 'workouts' ? paywall.freeWorkoutsPerProgram : paywall.freeCustomExercises;
}

/** Já não pode criar mais um? (`count` = quantos já tem). */
export function freeLimitReached(kind: FreeLimit, plan: Plan, count: number, paywall: AppConfig['paywall']): boolean {
  return paywall.enabled && plan === 'FREE' && count >= freeLimitOf(kind, paywall);
}

/**
 * Limites do coach: com plano pago, a quota de IA da configuração, biblioteca sem limite e as vagas do perfil;
 * sem plano pago, poucas gerações de programa por mês, biblioteca curta e um só aluno (`coach.freeSeats`).
 * Resumos semanais e relatórios mensais não contam na quota (o mensal é um por aluno e por mês).
 */
export function coachLimits(paid: boolean, cfg: Pick<AppConfig, 'coach' | 'ai'>): { library: number | null; aiPerMonth: number; seats: number | null } {
  return paid
    ? { library: null, aiPerMonth: cfg.ai.coachMonthlyQuota, seats: null }
    : { library: cfg.coach.freeLibraryPrograms, aiPerMonth: cfg.coach.freeAiPerMonth, seats: cfg.coach.freeSeats };
}

/** Vagas que valem de facto: as do perfil, cortadas ao limite grátis quando o coach não tem plano pago. */
export function coachSeats(profile: { seats: number; paid: boolean }, cfg: Pick<AppConfig, 'coach' | 'ai'>): number {
  const cap = coachLimits(profile.paid, cfg).seats;
  return cap === null ? profile.seats : Math.min(profile.seats, cap);
}

/** Um pedido de IA ainda pendente há mais do que isto falhou (a função morreu sem gravar): não conta. */
export const AI_PENDING_STALE_MS = 15 * 60 * 1000;

/** Conta na quota? Só gerações concluídas ou ainda a correr há pouco; as falhadas e as perdidas não gastam tentativa. */
export function countsForQuota(r: { status: string; createdAt: Date; retryAt?: Date | null }, now: Date): boolean {
  if (r.status === 'FAILED') return false;
  // Na fila (IA sobrecarregada) conta: o pedido continua de pé e vai ser feito.
  if (r.status === 'PENDING') return pendingAlive(r, now, AI_PENDING_STALE_MS);
  return true; // DONE ou APPLIED
}

/** Meses de histórico visíveis nos gráficos: `null` = sem corte (plano pago ou paywall desligado). */
export function chartMonthsLimit(plan: Plan, paywall: AppConfig['paywall']): number | null {
  return paywall.enabled && plan === 'FREE' ? paywall.freeChartMonths : null;
}

/** Primeiro dia visível com `months` meses de histórico até `today` (o dia é cortado a 28 para meses curtos). */
export function chartFrom(today: DateISO, months: number): DateISO {
  const [y, m, d] = today.split('-').map(Number) as [number, number, number];
  const total = y * 12 + (m - 1) - months;
  const yy = Math.floor(total / 12);
  const mm = (total % 12) + 1;
  return `${String(yy).padStart(4, '0')}-${String(mm).padStart(2, '0')}-${String(Math.min(d, 28)).padStart(2, '0')}`;
}

/** Interruptor da IA para os utilizadores: desligado, `ai` fica sem direito e sem aparecer (o resto não muda). */
export function withUserAi<T extends { features: { ai: boolean }; offered: { ai: boolean } }>(ent: T, usersEnabled: boolean): T {
  if (usersEnabled) return ent;
  return { ...ent, features: { ...ent.features, ai: false }, offered: { ...ent.offered, ai: false } };
}
