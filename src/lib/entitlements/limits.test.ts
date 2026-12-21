import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '@/lib/config/config';
import { AI_PENDING_STALE_MS, withUserAi, chartFrom, chartMonthsLimit, coachLimits, coachSeats, countsForQuota, freeLimitReached } from './limits';

describe('freeLimitReached', () => {
  const pw = DEFAULT_CONFIG.paywall;
  it('bloqueia o grátis no limite, nunca o premium', () => {
    expect(freeLimitReached('programs', 'FREE', 1, pw)).toBe(false);
    expect(freeLimitReached('programs', 'FREE', 2, pw)).toBe(true);
    expect(freeLimitReached('programs', 'PREMIUM', 50, pw)).toBe(false);
    expect(freeLimitReached('workouts', 'FREE', 5, pw)).toBe(true);
    expect(freeLimitReached('exercises', 'FREE', 9, pw)).toBe(false);
  });
  it('com o paywall desligado ninguém é bloqueado', () => {
    expect(freeLimitReached('programs', 'FREE', 99, { ...pw, enabled: false })).toBe(false);
  });
});

describe('coachLimits', () => {
  it('grátis: 2 na biblioteca, 3 gerações e 1 aluno; pago: quota da config e sem limite', () => {
    expect(coachLimits(false, DEFAULT_CONFIG)).toEqual({ library: 2, aiPerMonth: 3, seats: 1 });
    expect(coachLimits(true, DEFAULT_CONFIG)).toEqual({ library: null, aiPerMonth: 60, seats: null });
  });
  it('vagas: grátis corta a 1, pago usa as do perfil', () => {
    expect(coachSeats({ seats: 3, paid: false }, DEFAULT_CONFIG)).toBe(1);
    expect(coachSeats({ seats: 0, paid: false }, DEFAULT_CONFIG)).toBe(0);
    expect(coachSeats({ seats: 12, paid: true }, DEFAULT_CONFIG)).toBe(12);
  });
});

describe('countsForQuota', () => {
  const now = new Date('2026-12-12T12:00:00Z');
  it('só concluídas e pendentes recentes contam; falhadas e perdidas não', () => {
    expect(countsForQuota({ status: 'DONE', createdAt: new Date(0) }, now)).toBe(true);
    expect(countsForQuota({ status: 'APPLIED', createdAt: new Date(0) }, now)).toBe(true);
    expect(countsForQuota({ status: 'FAILED', createdAt: now }, now)).toBe(false);
    expect(countsForQuota({ status: 'PENDING', createdAt: new Date(now.getTime() - 60_000) }, now)).toBe(true);
    expect(countsForQuota({ status: 'PENDING', createdAt: new Date(now.getTime() - AI_PENDING_STALE_MS) }, now)).toBe(false);
  });

  it('na fila (IA sobrecarregada) continua a contar, mesmo criado há horas', () => {
    const createdAt = new Date(now.getTime() - 5 * 3600_000);
    expect(countsForQuota({ status: 'PENDING', createdAt, retryAt: new Date(now.getTime() + 30 * 60_000) }, now)).toBe(true);
    expect(countsForQuota({ status: 'PENDING', createdAt, retryAt: new Date(now.getTime() - 3 * 3600_000) }, now)).toBe(false);
  });
});

describe('chartMonthsLimit', () => {
  it('grátis com paywall: 3 meses; pago ou paywall desligado: sem corte', () => {
    expect(chartMonthsLimit('FREE', DEFAULT_CONFIG.paywall)).toBe(3);
    expect(chartMonthsLimit('PREMIUM', DEFAULT_CONFIG.paywall)).toBeNull();
    expect(chartMonthsLimit('FREE', { ...DEFAULT_CONFIG.paywall, enabled: false })).toBeNull();
  });
});

describe('chartFrom', () => {
  it('recua meses e atravessa o ano', () => {
    expect(chartFrom('2026-12-12', 3)).toBe('2026-09-12');
    expect(chartFrom('2026-02-15', 3)).toBe('2025-11-15');
    expect(chartFrom('2026-05-31', 3)).toBe('2026-02-28');
  });
});

describe('withUserAi', () => {
  const ent = { features: { ai: true, pro: true }, offered: { ai: true, pro: true } };
  it('desligado esconde só a IA; ligado deixa como está', () => {
    expect(withUserAi(ent, false)).toEqual({ features: { ai: false, pro: true }, offered: { ai: false, pro: true } });
    expect(withUserAi(ent, true)).toBe(ent);
  });
});
