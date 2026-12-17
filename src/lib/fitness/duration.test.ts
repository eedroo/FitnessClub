import { describe, expect, it } from 'vitest';
import { defaultTimeTarget, formatDuration, fromSeconds, timeUnit, toSeconds } from './duration';

describe('duração em minutos para cardio', () => {
  it('cardio em minutos, pranchas e alongamentos em segundos', () => {
    expect(timeUnit({ measure: 'DURATION', category: 'cardio' })).toBe('min');
    expect(timeUnit({ measure: 'DURATION', category: 'stretching' })).toBe('sec');
    expect(timeUnit({ measure: 'DURATION', category: 'strength' })).toBe('sec');
    expect(timeUnit({ measure: 'REPS_WEIGHT', category: 'cardio' })).toBe('sec');
  });
  it('converte nos dois sentidos, sempre guardando segundos', () => {
    expect(fromSeconds(1200, 'min')).toBe(20);
    expect(fromSeconds(90, 'min')).toBe(1.5);
    expect(fromSeconds(45, 'sec')).toBe(45);
    expect(toSeconds('20', 'min')).toBe(1200);
    expect(toSeconds('1,5', 'min')).toBe(90);
    expect(toSeconds('45', 'sec')).toBe(45);
    expect(toSeconds('  ', 'min')).toBeUndefined();
    expect(toSeconds('abc', 'min')).toBeNaN();
  });
  it('mostra no formato do locale', () => {
    expect(formatDuration(90, 'min', 'pt-BR')).toBe('1,5');
    expect(formatDuration(90, 'min', 'en')).toBe('1.5');
    expect(formatDuration(1200, 'min', 'pt-PT')).toBe('20');
  });
  it('alvo por defeito: 1 × 20 min no cardio', () => {
    expect(defaultTimeTarget('min', false)).toEqual({ targetSets: 1, targetSec: 1200 });
    expect(defaultTimeTarget('sec', true)).toEqual({ targetSets: 1, targetSec: 30 });
    expect(defaultTimeTarget('sec', false)).toEqual({ targetSets: 3, targetSec: 30 });
  });
});
