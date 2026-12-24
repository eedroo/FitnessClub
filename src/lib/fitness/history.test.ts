import { describe, expect, it } from 'vitest';
import { exerciseHeadline, historyPages, historyType, monthTotals, totalTime } from './history';

describe('filtro (?type=)', () => {
  it('Tudo por defeito; Treinos e Atividades; valores estranhos voltam a Tudo', () => {
    expect(historyType(undefined)).toBe('all');
    expect(historyType('workouts')).toBe('workouts');
    expect(historyType('activities')).toBe('activities');
    expect(historyType('x')).toBe('all');
  });
  it('páginas de «Mostrar mais antigas»', () => {
    expect(historyPages(undefined)).toBe(1);
    expect(historyPages('3')).toBe(3);
    expect(historyPages('999')).toBe(20);
    expect(historyPages('-1')).toBe(1);
  });
});

describe('totais do mês', () => {
  // Um mês com 230 treinos: a lista só traz 200 linhas, mas os totais vêm agregados da base de dados.
  const sessions = [
    { month: '2026-12', count: 230, sec: 230 * 50 * 60 },
    { month: '2026-11', count: 13, sec: 13 * 60 * 60 },
  ];
  const activities = [
    { month: '2026-12', count: 4, sec: 4 * 45 * 60 },
    { month: '2026-10', count: 2, sec: 2 * 30 * 60 },
  ];
  it('com mais de 200 sessões no mês, o total é o da base de dados (não o da lista)', () => {
    const m = monthTotals(sessions, activities, 'all');
    expect(m.get('2026-12')).toEqual({ workouts: 230, activities: 4, sec: 230 * 3000 + 4 * 2700 });
    expect(m.get('2026-10')).toEqual({ workouts: 0, activities: 2, sec: 3600 });
  });
  it('com filtro, só os totais desse tipo', () => {
    expect(monthTotals(sessions, activities, 'workouts').get('2026-12')).toEqual({ workouts: 230, activities: 0, sec: 230 * 3000 });
    expect(monthTotals(sessions, activities, 'activities').get('2026-12')).toEqual({ workouts: 0, activities: 4, sec: 4 * 2700 });
    expect(monthTotals(sessions, activities, 'workouts').has('2026-10')).toBe(false);
  });
  it('tempo total legível', () => {
    expect(totalTime(52 * 60)).toEqual({ unit: 'min', n: 52 });
    expect(totalTime(12 * 3600 + 20 * 60)).toEqual({ unit: 'h', n: 12 });
  });
});

describe('destaque de cada exercício', () => {
  const s = (reps: number, kg: number | null) => ({ reps, weightGrams: kg == null ? null : kg * 1000, durationSec: null });
  it('primeira vez, carga, reps e igual', () => {
    expect(exerciseHeadline([s(8, 100)], null)).toEqual({ kind: 'first' });
    expect(exerciseHeadline([s(8, 100), s(8, 100)], [s(8, 97.5), s(8, 97.5)])).toEqual({ kind: 'kg', delta: 2500 });
    expect(exerciseHeadline([s(12, 160), s(11, 160)], [s(11, 160), s(11, 160)])).toEqual({ kind: 'reps', delta: 1 });
    expect(exerciseHeadline([s(10, 45)], [s(10, 45)])).toEqual({ kind: 'same' });
    expect(exerciseHeadline([{ reps: null, weightGrams: null, durationSec: 50 }], [{ reps: null, weightGrams: null, durationSec: 45 }])).toEqual({ kind: 'sec', delta: 5 });
  });
});
