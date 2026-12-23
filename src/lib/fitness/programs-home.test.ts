import { describe, expect, it } from 'vitest';
import { lastDoneLabel, splitPrograms, upNext } from './programs-home';
import { todayPlan } from './today';

const program = { workouts: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] };
const base = { today: '2026-12-23' as const, program, lastWorkoutId: 'a', plannedDays: [1, 3, 5], activeSession: false, trainedToday: false };

describe('upNext (Treinos) = cartão do Hoje', () => {
  it('dia planeado, descanso, sem dias e depois do treino: o mesmo treino do Hoje', () => {
    for (const p of [base, { ...base, plannedDays: [0] }, { ...base, plannedDays: [] }, { ...base, trainedToday: true }]) {
      const plan = todayPlan(p);
      expect(upNext(plan)).toBe(plan.workoutId);
      expect(upNext(plan)).not.toBeNull();
    }
  });

  it('segue a rotação: depois de A vem B', () => {
    expect(upNext(todayPlan(base))).toBe('b');
    expect(upNext(todayPlan({ ...base, lastWorkoutId: 'c' }))).toBe('a');
  });

  it('com um treino a meio, nenhum fica «A seguir»', () => {
    expect(upNext(todayPlan({ ...base, activeSession: true }))).toBeNull();
  });
});

describe('splitPrograms', () => {
  const ps = [{ id: 'x' }, { id: 'y' }, { id: 'z' }];
  it('o atual primeiro e os outros sem ele', () => {
    expect(splitPrograms(ps, 'y')).toEqual({ current: { id: 'y' }, others: [{ id: 'x' }, { id: 'z' }] });
  });
  it('sem atual, todos são outros; sem outros, lista vazia', () => {
    expect(splitPrograms(ps, null).others).toHaveLength(3);
    expect(splitPrograms([{ id: 'x' }], 'x').others).toEqual([]);
  });
});

describe('lastDoneLabel', () => {
  it('nunca feito: sem data', () => expect(lastDoneLabel(null, '2026-12-23')).toBeNull());
  it('hoje, ontem e data', () => {
    expect(lastDoneLabel('2026-12-23', '2026-12-23')?.kind).toBe('today');
    expect(lastDoneLabel('2026-12-22', '2026-12-23')?.kind).toBe('yesterday');
    expect(lastDoneLabel('2026-12-19', '2026-12-23')).toEqual({ kind: 'date', date: '2026-12-19' });
  });
});
