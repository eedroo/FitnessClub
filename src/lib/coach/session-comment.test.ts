import { describe, expect, it } from 'vitest';
import { checkComment, commentFacts, commentPrompt, fakeComment } from './session-comment';
import { reviewExercise } from './session-review';

const set = (kg: number, reps: number, pr = false) => ({ reps, weightGrams: kg * 1000, durationSec: null, prKinds: pr ? ['weight'] : [] });

describe('commentFacts', () => {
  const target = { sets: 4, repsMin: 10, repsMax: 12, sec: null, restSec: 90 };
  const sets = [set(50, 14), set(60, 8, true), set(60, 8), set(60, 8)];
  const facts = commentFacts({
    workout: 'Dia 2',
    sets: 4,
    reps: 38,
    volumeGrams: 2_140_000,
    durationSec: 3199,
    avgRestSec: 94,
    previous: null,
    exercises: [{ name: 'Puxada', sets, previous: null, review: reviewExercise({ measure: 'REPS_WEIGHT', equipment: 'cable', target, sets, previous: null }) }],
  });

  it('resume os números do treino sem dados pessoais', () => {
    expect(facts.totals).toEqual({ sets: 4, reps: 38, volumeKg: 2140, minutes: 53, avgRestSec: 94, records: 1 });
    expect(facts.exercises[0]).toMatchObject({ name: 'Puxada', target: { sets: 4, reps: '10-12', restSec: 90 }, result: 'mixed', records: 1 });
    expect(facts.exercises[0]!.done[1]).toEqual({ reps: 8, kg: 60, sec: null });
    expect(commentPrompt(facts, 'pt-BR')).toContain('Brazilian Portuguese');
  });

  it('a resposta falsa passa na validação', () => {
    expect(checkComment(fakeComment(facts, 'pt-PT')).ok).toBe(true);
    expect(checkComment({ text: 'curto' }).ok).toBe(false);
  });
});
