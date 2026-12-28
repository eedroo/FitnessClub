import { describe, expect, it } from 'vitest';
import { filterOptions, pickRecent, pickerGroups, recentBest, toggleOrdered, NO_FILTERS, type RecentRow } from './exercise-browse';
import type { ExerciseView } from './types';

const ex = (id: string, o: Partial<ExerciseView> = {}): ExerciseView => ({ id, source: 'LIBRARY', name: id, nameEn: id, category: 'strength', measure: 'REPS_WEIGHT', primaryMuscles: ['chest'], secondaryMuscles: [], equipment: 'barbell', thumb: null, ...o });
const row = (exerciseId: string, date: string, o: Partial<RecentRow> = {}): RecentRow => ({ exerciseId, date, weightGrams: null, reps: null, durationSec: null, ...o });

describe('R72 feitos há pouco', () => {
  it('até cinco, sem repetir, só os que existem, do mais recente', () => {
    const rows = [row('a', '2026-12-27'), row('b', '2026-12-27'), row('a', '2026-12-20'), row('gone', '2026-12-19'), row('c', '2026-12-18'), row('d', '2026-12-15'), row('e', '2026-12-14'), row('f', '2026-12-10')];
    const usable = new Set(['a', 'b', 'c', 'd', 'e', 'f']);
    expect(pickRecent(rows, usable).map((r) => r.exerciseId)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(pickRecent(rows, usable)[0]!.date).toBe('2026-12-27');
    expect(pickRecent([], usable)).toEqual([]);
  });

  it('o melhor conforme como se regista', () => {
    expect(recentBest(row('a', 'x', { weightGrams: 80000, reps: 6 }), 'REPS_WEIGHT')).toEqual({ kind: 'weight', grams: 80000, reps: 6 });
    expect(recentBest(row('a', 'x', { reps: 15 }), 'REPS_WEIGHT')).toEqual({ kind: 'reps', reps: 15 });
    expect(recentBest(row('a', 'x', { reps: 20 }), 'REPS')).toEqual({ kind: 'reps', reps: 20 });
    expect(recentBest(row('a', 'x', { durationSec: 60 }), 'DURATION')).toEqual({ kind: 'time', sec: 60 });
    expect(recentBest(row('a', 'x'), 'DURATION')).toBeNull();
  });
});

describe('R72 seletor', () => {
  const all = [ex('lib1'), ex('lib2'), ex('mine1', { source: 'CUSTOM' }), ex('lib3', { primaryMuscles: ['quadriceps'], equipment: null })];
  it('grupos sem repetidos', () => {
    const g = pickerGroups(all, ['lib2', 'mine1'], '', NO_FILTERS);
    expect(g.map((x) => x.key)).toEqual(['mine', 'recent', 'library']);
    expect(g[0]!.items.map((e) => e.id)).toEqual(['mine1']);
    expect(g[1]!.items.map((e) => e.id)).toEqual(['lib2']);
    expect(g[2]!.items.map((e) => e.id)).toEqual(['lib1', 'lib3']);
    const ids = g.flatMap((x) => x.items.map((e) => e.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('o coach não vê feitos há pouco; com pesquisa, uma lista com os meus primeiro', () => {
    expect(pickerGroups(all, [], '', NO_FILTERS).map((x) => x.key)).toEqual(['mine', 'library']);
    const r = pickerGroups(all, ['lib2'], 'i', NO_FILTERS);
    expect(r.map((x) => x.key)).toEqual(['results']);
    expect(r[0]!.items[0]!.id).toBe('mine1');
    expect(pickerGroups(all, ['lib2'], '', { ...NO_FILTERS, equipment: 'none' })[0]!.items.map((e) => e.id)).toEqual(['lib3']);
  });

  it('a ordem da escolha é a ordem em que entram', () => {
    let s: string[] = [];
    s = toggleOrdered(s, 'c', true);
    s = toggleOrdered(s, 'a', true);
    s = toggleOrdered(s, 'b', true);
    expect(s).toEqual(['c', 'a', 'b']);
    s = toggleOrdered(s, 'a', true);
    expect(s).toEqual(['c', 'b']);
    expect(toggleOrdered(['x'], 'y', false)).toEqual(['y']);
    expect(toggleOrdered(['x'], 'x', false)).toEqual([]);
  });

  it('opções dos filtros só com o que existe', () => {
    expect(filterOptions(all, 'muscle')).toEqual(['chest', 'quadriceps']);
    expect(filterOptions(all, 'equipment')).toEqual(['barbell', 'none']);
  });
});
