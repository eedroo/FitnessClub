import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, mergeConfig } from './config';

describe('mergeConfig', () => {
  it('sem nada guardado devolve os valores por omissão', () => {
    expect(mergeConfig(null)).toEqual(DEFAULT_CONFIG);
    expect(mergeConfig(null).coach.defaultSeats).toBe(3);
    expect(mergeConfig(null).paywall.enabled).toBe(true);
  });
  it('aplica só chaves conhecidas e do tipo certo', () => {
    const c = mergeConfig({ coach: { defaultSeats: 5, chatPerDay: 'x', extra: 1 }, paywall: { enabled: false }, junk: {} });
    expect(c.coach.defaultSeats).toBe(5);
    expect(c.coach.chatPerDay).toBe(DEFAULT_CONFIG.coach.chatPerDay);
    expect(c.paywall.enabled).toBe(false);
    expect((c as unknown as Record<string, unknown>).junk).toBeUndefined();
    expect((c.coach as unknown as Record<string, unknown>).extra).toBeUndefined();
  });
  it('recusa números negativos ou inválidos', () => {
    expect(mergeConfig({ coach: { defaultSeats: -1 } }).coach.defaultSeats).toBe(3);
    expect(mergeConfig({ coach: { defaultSeats: Number.NaN } }).coach.defaultSeats).toBe(3);
  });
});
