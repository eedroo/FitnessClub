import type { Plan } from '@prisma/client';
import type { AppConfig } from '@/lib/config/config';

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

/** Limites do coach: com plano pago, a quota de IA da configuração e biblioteca sem limite. */
export function coachLimits(paid: boolean, cfg: Pick<AppConfig, 'coach' | 'ai'>): { library: number | null; aiPerMonth: number } {
  return paid ? { library: null, aiPerMonth: cfg.ai.coachMonthlyQuota } : { library: cfg.coach.freeLibraryPrograms, aiPerMonth: cfg.coach.freeAiPerMonth };
}
