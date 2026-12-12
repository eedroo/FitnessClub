import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '@/lib/config/config';
import { coachLimits, freeLimitReached } from './limits';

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
  it('grátis: 2 na biblioteca e 3 gerações; pago: quota da config e sem limite', () => {
    expect(coachLimits(false, DEFAULT_CONFIG)).toEqual({ library: 2, aiPerMonth: 3 });
    expect(coachLimits(true, DEFAULT_CONFIG)).toEqual({ library: null, aiPerMonth: 120 });
  });
});
