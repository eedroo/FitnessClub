import { z } from 'zod';

/**
 * Corpo na anamnese: altura, idade e sexo (opcional) → IMC, faixa de peso saudável para a altura e uma faixa
 * estimada de % de gordura. Tudo estimativa a partir do IMC (não mede composição corporal). Puro.
 */
export type BodySex = 'FEMALE' | 'MALE';
export type BmiClass = 'under' | 'normal' | 'over' | 'obese';

export const BODY_LIMITS = {
  minHeightCm: 100,
  maxHeightCm: 250,
  minAge: 12,
  maxAge: 100,
} as const;

/** IMC com uma casa decimal. */
export function bmi(grams: number, heightCm: number): number {
  const m = heightCm / 100;
  return Math.round((grams / 1000 / (m * m)) * 10) / 10;
}

/** Faixas da OMS para adultos. */
export function bmiClass(value: number): BmiClass {
  if (value < 18.5) return 'under';
  if (value < 25) return 'normal';
  if (value < 30) return 'over';
  return 'obese';
}

/** Peso com IMC entre 18,5 e 24,9 para a altura, arredondado aos 100 g. */
export function healthyRange(heightCm: number): {
  minGrams: number;
  maxGrams: number;
} {
  const m2 = (heightCm / 100) ** 2;
  const r = (bmiValue: number) => Math.round((bmiValue * m2 * 1000) / 100) * 100;
  return { minGrams: r(18.5), maxGrams: r(24.9) };
}

export function ageFrom(birthYear: number, year: number): number {
  return year - birthYear;
}

/**
 * % de gordura estimada (Deurenberg 1991: 1,2·IMC + 0,23·idade − 10,8·sexo − 5,4) com ±4 pontos (o erro típico da
 * fórmula). Sem sexo, junta as duas faixas. Só para adultos (18+); fora disso, `null`.
 */
export function bodyFatRange(bmiValue: number, age: number, sex: BodySex | null): { min: number; max: number } | null {
  if (age < 18) return null;
  const est = (male: 0 | 1) => 1.2 * bmiValue + 0.23 * age - 10.8 * male - 5.4;
  const lo = sex === 'FEMALE' ? est(0) : est(1);
  const hi = sex === 'MALE' ? est(1) : est(0);
  const clamp = (v: number) => Math.min(60, Math.max(3, Math.round(v)));
  return { min: clamp(lo - 4), max: clamp(hi + 4) };
}

export interface BodySummary {
  age: number | null;
  bmi: number | null;
  bmiClass: BmiClass | null;
  healthy: { minGrams: number; maxGrams: number } | null;
  fat: { min: number; max: number } | null;
}

/** O que o coach lê na anamnese; cada parte só aparece com os dados de que precisa. */
export function bodySummary(input: { grams: number | null; heightCm: number | null; birthYear: number | null; sex: BodySex | null; year: number }): BodySummary {
  const age = input.birthYear ? ageFrom(input.birthYear, input.year) : null;
  const value = input.grams && input.heightCm ? bmi(input.grams, input.heightCm) : null;
  return {
    age,
    bmi: value,
    // As faixas do IMC são para adultos; abaixo dos 18 fica só o número.
    bmiClass: value !== null && (age === null || age >= 18) ? bmiClass(value) : null,
    healthy: input.heightCm && (age === null || age >= 18) ? healthyRange(input.heightCm) : null,
    fat: value !== null && age !== null ? bodyFatRange(value, age, input.sex) : null,
  };
}

/** Ano de nascimento a partir do que a pessoa escreveu (ano ou idade). `undefined` = inválido; `null` = vazio. */
export function resolveBirthYear(input: { birthYear?: number | null; age?: number | null }, year: number): number | null | undefined {
  const ok = (by: number) => {
    const age = year - by;
    return Number.isInteger(by) && age >= BODY_LIMITS.minAge && age <= BODY_LIMITS.maxAge;
  };
  if (input.birthYear != null) return ok(input.birthYear) ? input.birthYear : undefined;
  if (input.age != null) return ok(year - input.age) ? year - input.age : undefined;
  return null;
}

const optInt = z.number().int().nullable().optional();

/** Corpo da anamnese (Server Action). A meta usa as direcções de `BodyGoal`; o peso-alvo é texto em kg. */
export const anamnesisBodySchema = z.object({
  heightCm: z.number().int().min(BODY_LIMITS.minHeightCm).max(BODY_LIMITS.maxHeightCm).nullable(),
  birthYear: optInt,
  age: optInt,
  sex: z.enum(['FEMALE', 'MALE']).nullable(),
  goal: z.enum(['GAIN', 'MAINTAIN', 'LOSE']).nullable(),
  targetKg: z.string().max(10).nullable().optional(),
});

export type AnamnesisBodyInput = z.input<typeof anamnesisBodySchema>;

/** Ritmo semanal por omissão quando a meta nasce na anamnese (a pessoa ajusta depois no Corpo). */
export const DEFAULT_GOAL_RATE = { GAIN: 250, MAINTAIN: 0, LOSE: 500 } as const;
