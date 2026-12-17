import { describe, expect, it } from 'vitest';
import { reviewExercise } from './session-review';

const s = (weightKg: number, reps: number) => ({ reps, weightGrams: weightKg * 1000, durationSec: null });
const target = { sets: 4, repsMin: 10, repsMax: 12, sec: null, restSec: 90 };

describe('reviewExercise', () => {
  it('marca séries abaixo da faixa e sugere completar', () => {
    const r = reviewExercise({ measure: 'REPS_WEIGHT', equipment: 'cable', target, sets: [s(50, 14), s(60, 8), s(60, 8), s(60, 8)], previous: null });
    expect(r.verdict).toBe('mixed');
    expect(r.below).toBe(3);
    expect(r.above).toBe(1);
    expect(r.missing).toBe(0);
    expect(r.planned).toBeNull();
    expect(r.next?.kind).toBe('add-rep');
  });

  it('dentro da faixa: compara com o que a app sugeria', () => {
    const r = reviewExercise({ measure: 'REPS_WEIGHT', equipment: 'barbell', target, sets: [s(58, 11), s(58, 10), s(58, 10)], previous: [s(58, 10), s(58, 10), s(58, 10)] });
    expect(r.verdict).toBe('in-range');
    expect(r.missing).toBe(1);
    expect(r.planned?.kind).toBe('complete-sets');
  });

  it('sem alvo não há veredicto', () => {
    const r = reviewExercise({ measure: 'REPS_WEIGHT', equipment: null, target: null, sets: [s(20, 10)], previous: null });
    expect(r.verdict).toBeNull();
    expect(r.next).toBeNull();
  });

  it('exercícios de tempo não contam faixa de reps', () => {
    const r = reviewExercise({ measure: 'DURATION', equipment: null, target: { ...target, sec: 30 }, sets: [{ reps: null, weightGrams: null, durationSec: 30 }], previous: null });
    expect(r.verdict).toBeNull();
  });
});
