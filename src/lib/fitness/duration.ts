import type { ExerciseMeasure } from './types';

/**
 * Unidade em que se mostra e escreve o tempo de um exercício. Cardio (esteira, bicicleta, elíptico…) em minutos;
 * o resto (pranchas, alongamentos) em segundos. Na base guarda-se sempre em segundos.
 */
export type TimeUnit = 'min' | 'sec';

export function timeUnit(ex: { measure: ExerciseMeasure; category: string }): TimeUnit {
  return ex.measure === 'DURATION' && ex.category === 'cardio' ? 'min' : 'sec';
}

/** Segundos → valor na unidade (minutos com uma casa decimal no máximo: 90 s → 1,5). */
export function fromSeconds(sec: number, unit: TimeUnit): number {
  return unit === 'min' ? Math.round(sec / 6) / 10 : sec;
}

/** Texto escrito pela pessoa (aceita vírgula) → segundos inteiros; `undefined` se vazio, `NaN` se inválido. */
export function toSeconds(text: string, unit: TimeUnit): number | undefined {
  const s = text.trim().replace(',', '.');
  if (s === '') return undefined;
  const n = Number(s);
  if (!Number.isFinite(n)) return NaN;
  return unit === 'min' ? Math.round(n * 60) : Math.round(n);
}

/** Para mostrar ou pôr num campo, no formato do locale: "20" (min), "1,5" (min) ou "45" (s). */
export function formatDuration(sec: number, unit: TimeUnit, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1, useGrouping: false }).format(fromSeconds(sec, unit));
}

/** Alvo por defeito quando se junta um exercício de tempo a um treino. */
export function defaultTimeTarget(unit: TimeUnit, stretch: boolean): { targetSets: number; targetSec: number } {
  if (unit === 'min') return { targetSets: 1, targetSec: 20 * 60 };
  return { targetSets: stretch ? 1 : 3, targetSec: 30 };
}
