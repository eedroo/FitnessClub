import { describe, expect, it } from 'vitest';
import { cleanDays, daysForWeek, nextWorkouts, plannedOn, upcomingDays } from './week-plan';

// 2026-12-13 é domingo.
const plans = [{ weekStart: '2026-12-20', days: [1, 3], answeredAt: new Date() }];

describe('plano da semana do aluno', () => {
  it('sem resposta valem os dias habituais', () => {
    expect(daysForWeek('2026-12-16', [2, 4], plans)).toEqual({ days: [2, 4], confirmed: false });
  });
  it('com resposta para essa semana valem os dias respondidos', () => {
    expect(daysForWeek('2026-12-22', [2, 4], plans)).toEqual({ days: [1, 3], confirmed: true });
  });
  it('um pedido ainda sem resposta não conta', () => {
    expect(daysForWeek('2026-12-22', [2], [{ weekStart: '2026-12-20', days: [], answeredAt: null }])).toEqual({ days: [2], confirmed: false });
  });
  it('plannedOn vê o dia da semana da data', () => {
    expect(plannedOn('2026-12-21', [], plans).planned).toBe(true); // segunda
    expect(plannedOn('2026-12-22', [], plans).planned).toBe(false); // terça
  });
  it('próximos dias juntam as duas semanas', () => {
    // De quarta 16 a quarta 23: quinta 17 (habitual), segunda 21 e quarta 23 (confirmados).
    expect(upcomingDays('2026-12-16', [4], plans)).toEqual([
      { date: '2026-12-17', confirmed: false },
      { date: '2026-12-21', confirmed: true },
      { date: '2026-12-23', confirmed: true },
    ]);
  });
});

describe('nextWorkouts', () => {
  it('segue a ordem depois do último feito e volta ao início', () => {
    expect(nextWorkouts(['a', 'b', 'c'], 'b', 3)).toEqual(['c', 'a', 'b']);
  });
  it('sem treino feito começa no primeiro', () => {
    expect(nextWorkouts(['a', 'b'], null, 3)).toEqual(['a', 'b', 'a']);
    expect(nextWorkouts(['a', 'b'], 'x', 1)).toEqual(['a']);
  });
  it('programa vazio não tem treinos', () => {
    expect(nextWorkouts([], null, 2)).toEqual([]);
  });
});

describe('cleanDays', () => {
  it('fica só com 0–6, sem repetir e por ordem', () => {
    expect(cleanDays([5, 1, 1, 7, -1, 2.5, 0])).toEqual([0, 1, 5]);
  });
});
