import { describe, expect, it } from 'vitest';
import { daySummary, exerciseMenu, progressDelta, splitFive } from './exercise-view';

const kg = (g: number) => String(g / 1000).replace('.', ',');
const time = (s: number) => (s < 0 ? '{list} s' : String(s));
const reps = (l: string) => `${l} reps`;

describe('R73 resumo do dia', () => {
  it('mesma carga, cargas diferentes, sem carga e tempo', () => {
    expect(daySummary([{ reps: 12, weightGrams: 160000, durationSec: null }, { reps: 11, weightGrams: 160000, durationSec: null }], kg, time, reps)).toBe('12 · 11 × 160 kg');
    expect(daySummary([{ reps: 12, weightGrams: 160000, durationSec: null }, { reps: 10, weightGrams: 152500, durationSec: null }], kg, time, reps)).toBe('12 × 160 · 10 × 152,5 kg');
    expect(daySummary([{ reps: 15, weightGrams: null, durationSec: null }, { reps: 12, weightGrams: 0, durationSec: null }], kg, time, reps)).toBe('15 · 12 reps');
    expect(daySummary([{ reps: null, weightGrams: null, durationSec: 60 }, { reps: null, weightGrams: null, durationSec: 45 }], kg, time, reps)).toBe('60 · 45 s');
    expect(daySummary([], kg, time, reps)).toBe('');
  });
});

describe('R73 evolução, recordes e menu', () => {
  it('diferença para a primeira sessão', () => {
    expect(progressDelta([140000, 150000, 160000])).toEqual({ now: 160000, diff: 20000, pct: (20000 / 140000) * 100, sessions: 3 });
    expect(progressDelta([])).toBeNull();
    expect(progressDelta([0, 10])!.pct).toBeNull();
  });

  it('cinco recordes e o resto', () => {
    const r = splitFive([1, 2, 3, 4, 5, 6, 7]);
    expect(r.shown).toEqual([1, 2, 3, 4, 5]);
    expect(r.hidden).toEqual([6, 7]);
  });

  it('menu só com o possível', () => {
    expect(exerciseMenu({ custom: false, archived: false, workouts: 2, hasHistory: false, pair: false })).toEqual(['add', 'note']);
    expect(exerciseMenu({ custom: true, archived: false, workouts: 0, hasHistory: true, pair: true })).toEqual(['note', 'edit', 'archive', 'move', 'double']);
    expect(exerciseMenu({ custom: true, archived: true, workouts: 3, hasHistory: true, pair: false })).toEqual(['note', 'move']);
  });
});
