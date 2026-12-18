import { describe, expect, it } from 'vitest';
import { anamnesisBodySchema, bmi, bmiClass, bodyFatRange, bodySummary, healthyRange, resolveBirthYear } from './bmi';

describe('bmi', () => {
  it('calcula com uma casa', () => {
    expect(bmi(80_000, 180)).toBe(24.7);
    expect(bmi(62_500, 165)).toBe(23);
  });
  it('classifica pelas faixas da OMS', () => {
    expect(bmiClass(18.4)).toBe('under');
    expect(bmiClass(18.5)).toBe('normal');
    expect(bmiClass(24.9)).toBe('normal');
    expect(bmiClass(25)).toBe('over');
    expect(bmiClass(30)).toBe('obese');
  });
  it('faixa saudável para a altura', () => {
    expect(healthyRange(180)).toEqual({ minGrams: 59_900, maxGrams: 80_700 });
  });
});

describe('bodyFatRange', () => {
  it('estima com ±4 pontos', () => {
    // 1.2·24.7 + 0.23·30 − 10.8 − 5.4 = 20.34
    expect(bodyFatRange(24.7, 30, 'MALE')).toEqual({ min: 16, max: 24 });
    // + 10.8 → 31.14
    expect(bodyFatRange(24.7, 30, 'FEMALE')).toEqual({ min: 27, max: 35 });
  });
  it('sem sexo junta as duas faixas', () => {
    expect(bodyFatRange(24.7, 30, null)).toEqual({ min: 16, max: 35 });
  });
  it('menores de idade: nada', () => {
    expect(bodyFatRange(21, 16, 'MALE')).toBeNull();
  });
});

describe('bodySummary', () => {
  it('cada parte só com os dados de que precisa', () => {
    expect(
      bodySummary({
        grams: null,
        heightCm: 170,
        birthYear: null,
        sex: null,
        year: 2026,
      }),
    ).toEqual({
      age: null,
      bmi: null,
      bmiClass: null,
      healthy: { minGrams: 53_500, maxGrams: 72_000 },
      fat: null,
    });
    const s = bodySummary({
      grams: 80_000,
      heightCm: 180,
      birthYear: 1996,
      sex: 'MALE',
      year: 2026,
    });
    expect(s).toMatchObject({
      age: 30,
      bmi: 24.7,
      bmiClass: 'normal',
      fat: { min: 16, max: 24 },
    });
  });
  it('abaixo dos 18: só o número do IMC', () => {
    const s = bodySummary({
      grams: 60_000,
      heightCm: 170,
      birthYear: 2010,
      sex: null,
      year: 2026,
    });
    expect(s).toMatchObject({
      age: 16,
      bmi: 20.8,
      bmiClass: null,
      healthy: null,
      fat: null,
    });
  });
});

describe('resolveBirthYear', () => {
  it('aceita ano ou idade', () => {
    expect(resolveBirthYear({ birthYear: 1990 }, 2026)).toBe(1990);
    expect(resolveBirthYear({ age: 30 }, 2026)).toBe(1996);
    expect(resolveBirthYear({}, 2026)).toBeNull();
  });
  it('recusa fora dos limites', () => {
    expect(resolveBirthYear({ birthYear: 2020 }, 2026)).toBeUndefined();
    expect(resolveBirthYear({ age: 140 }, 2026)).toBeUndefined();
  });
});

describe('anamnesisBodySchema', () => {
  it('valida a altura', () => {
    expect(anamnesisBodySchema.safeParse({ heightCm: 175, sex: null, goal: 'LOSE' }).success).toBe(true);
    expect(anamnesisBodySchema.safeParse({ heightCm: 40, sex: null, goal: null }).success).toBe(false);
  });
});
