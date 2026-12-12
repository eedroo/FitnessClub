import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, mergeConfig } from './config';
import { CONFIG_FIELDS, configFromForm, configValue, formValues } from './fields';

describe('campos do admin', () => {
  it('cada campo aponta para um valor que existe', () => {
    for (const f of CONFIG_FIELDS) expect(['number', 'boolean']).toContain(typeof configValue(DEFAULT_CONFIG, f.path));
  });
  it('sem mudanças não guarda nada; bytes vão e voltam em MB', () => {
    const values = formValues(DEFAULT_CONFIG);
    expect(values['coach.imageMaxBytes']).toBe(8);
    expect(configFromForm(values, null)).toEqual({ value: {}, error: null });
  });
  it('guarda só o que muda e mantém o resto do guardado', () => {
    const values = { ...formValues(DEFAULT_CONFIG), 'coach.freeSeats': 2, 'coach.imageMaxBytes': 5, 'paywall.enabled': false };
    const res = configFromForm(values, { coach: { consentVersion: 'x', freeSeats: 9 } });
    expect(res.value).toEqual({ coach: { consentVersion: 'x', freeSeats: 2, imageMaxBytes: 5 * 1024 * 1024 }, paywall: { enabled: false } });
    const cfg = mergeConfig(res.value);
    expect(cfg.coach.freeSeats).toBe(2);
    expect(cfg.paywall.enabled).toBe(false);
  });
  it('voltar ao valor por omissão apaga a chave', () => {
    const res = configFromForm(formValues(DEFAULT_CONFIG), { ai: { coachMonthlyQuota: 120 } });
    expect(res.value).toEqual({});
  });
  it('recusa negativos, acima do máximo e tipos errados', () => {
    const base = formValues(DEFAULT_CONFIG);
    expect(configFromForm({ ...base, 'coach.freeSeats': -1 }, null).error).toMatch(/Alunos/);
    expect(configFromForm({ ...base, 'coach.freeSeats': 1000 }, null).error).toMatch(/0 a 100/);
    expect(configFromForm({ ...base, 'paywall.enabled': 'sim' }, null).error).toBeTruthy();
  });
});
