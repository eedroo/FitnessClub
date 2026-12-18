import { describe, expect, it } from 'vitest';
import { freeWeightLoad } from './load';
import { suggestProgression, weightIncrementGrams } from './progression';

const db = (id: string, name?: string) => freeWeightLoad({ id, name, equipment: 'dumbbell', measure: 'REPS_WEIGHT' });

describe('halteres: soma dos dois ou peso de um', () => {
  it('dois halteres → soma', () => {
    expect(db('Dumbbell_Bench_Press')).toBe('pair');
    expect(db('Incline_Dumbbell_Press')).toBe('pair');
    expect(db('Hammer_Curls')).toBe('pair');
    expect(db('Dumbbell_Alternate_Bicep_Curl')).toBe('pair');
    expect(db('Side_Lateral_Raise')).toBe('pair');
  });
  it('um halter → o peso dele', () => {
    expect(db('One-Arm_Dumbbell_Row')).toBe('single');
    expect(db('One_Arm_Dumbbell_Bench_Press')).toBe('single');
    expect(db('Concentration_Curls')).toBe('single');
    expect(db('Bent-Arm_Dumbbell_Pullover')).toBe('single');
    expect(db('Standing_Dumbbell_Triceps_Extension')).toBe('single');
    expect(db('custom_1', 'Remada unilateral')).toBe('single');
    expect(freeWeightLoad({ id: 'Goblet_Squat', equipment: 'kettlebells' })).toBe('single');
    expect(freeWeightLoad({ id: 'Double_Kettlebell_Jerk', equipment: 'kettlebells' })).toBe('pair');
  });
  it('fora dos pesos livres ou sem carga: nada', () => {
    expect(freeWeightLoad({ id: 'Barbell_Squat', equipment: 'barbell' })).toBeNull();
    expect(freeWeightLoad({ id: 'Dumbbell_Bench_Press', equipment: 'dumbbell', measure: 'REPS' })).toBeNull();
  });
  it('subida de carga: +2 kg em cada halter (soma +4 kg) ou +2 kg num só', () => {
    expect(weightIncrementGrams('dumbbell', 'pair')).toBe(4000);
    expect(weightIncrementGrams('dumbbell', 'single')).toBe(2000);
    expect(weightIncrementGrams('dumbbell')).toBe(2000);
    expect(weightIncrementGrams('barbell')).toBe(2500);
    const s = suggestProgression({
      measure: 'REPS_WEIGHT', equipment: 'dumbbell', load: 'pair',
      last: { date: '2026-12-01', sets: [12, 12, 12].map((reps) => ({ reps, weightGrams: 45000, durationSec: null })) },
      target: { sets: 3, repsMin: 8, repsMax: 12 },
    });
    expect(s?.kind).toBe('add-weight');
    expect(s?.sets[0]?.weightGrams).toBe(49000);
  });
});
