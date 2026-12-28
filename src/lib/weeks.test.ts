import { describe, expect, it } from 'vitest';
import { addMonths, isMonthKey, isSunday, lastFinishedWeekStart, monthGrid, reportWeekStart, weekInProgress, monthKey, shiftWeek, upcomingWeekStart, planningWeekStart, weekDays, weekKey, weekStartOf, weeksOfMonth, weekdayIndex, weekStreak } from './weeks';

describe('semanas (começam ao domingo)', () => {
  it('quarta 6 de maio → domingo 3 de maio, semana 1 de maio', () => {
    expect(weekStartOf('2026-05-06')).toBe('2026-05-03');
    expect(weekKey('2026-05-03')).toEqual({ start: '2026-05-03', year: 2026, month: 5, weekOfMonth: 1 });
  });

  it('1 e 2 de maio pertencem à última semana de abril', () => {
    expect(weekStartOf('2026-05-01')).toBe('2026-04-26');
    expect(weekStartOf('2026-05-02')).toBe('2026-04-26');
    expect(weekKey('2026-04-26')).toMatchObject({ month: 4, weekOfMonth: 4 });
  });

  it('um domingo é o início da sua própria semana', () => {
    expect(weekStartOf('2026-05-03')).toBe('2026-05-03');
    expect(isSunday('2026-05-03')).toBe(true);
    expect(isSunday('2026-05-04')).toBe(false);
  });

  it('domingos de maio de 2026', () => {
    expect(weeksOfMonth(2026, 5)).toEqual(['2026-05-03', '2026-05-10', '2026-05-17', '2026-05-24', '2026-05-31']);
    expect(weeksOfMonth(2026, 2)).toEqual(['2026-02-01', '2026-02-08', '2026-02-15', '2026-02-22']);
  });

  it('1 de janeiro de 2026 pertence à semana 4 de dezembro de 2025', () => {
    expect(weekStartOf('2026-01-01')).toBe('2025-12-28');
    expect(weekKey('2025-12-28')).toMatchObject({ year: 2025, month: 12, weekOfMonth: 4 });
  });

  it('weekKey lança erro se não for domingo', () => {
    expect(() => weekKey('2026-05-04')).toThrow();
  });

  it('weekDays devolve domingo → sábado', () => {
    expect(weekDays('2026-04-26')).toEqual([
      '2026-04-26', '2026-04-27', '2026-04-28', '2026-04-29', '2026-04-30', '2026-05-01', '2026-05-02',
    ]);
  });
});

describe('monthGrid', () => {
  it('maio de 2026: 6 linhas, começa numa sexta', () => {
    const grid = monthGrid(2026, 5);
    expect(grid).toHaveLength(6);
    expect(grid[0]).toEqual([null, null, null, null, null, '2026-05-01', '2026-05-02']);
    expect(grid[5]).toEqual(['2026-05-31', null, null, null, null, null, null]);
    expect(grid.flat().filter(Boolean)).toHaveLength(31);
  });

  it('fevereiro de 2026 cabe em 4 linhas exactas', () => {
    const grid = monthGrid(2026, 2);
    expect(grid).toHaveLength(4);
    expect(grid[0]?.[0]).toBe('2026-02-01');
    expect(grid[3]?.[6]).toBe('2026-02-28');
  });

  it('todas as linhas têm 7 células', () => {
    for (let m = 1; m <= 12; m++) for (const row of monthGrid(2026, m)) expect(row).toHaveLength(7);
  });
});

describe('meses', () => {
  it('monthKey / isMonthKey', () => {
    expect(monthKey(2026, 5)).toBe('2026-05');
    expect(isMonthKey('2026-05')).toBe(true);
    expect(isMonthKey('2026-13')).toBe(false);
    expect(isMonthKey('2026-5')).toBe(false);
  });
  it('addMonths atravessa anos', () => {
    expect(addMonths(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(addMonths(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
  });
});

describe('fecho do ranking ao domingo', () => {
  it('fecha a semana que acabou ontem, não a seguinte', () => {
    expect(lastFinishedWeekStart('2026-12-06')).toBe('2026-11-29');
    // o erro antigo: shiftWeek(x, -1) avança uma semana (a semana que ainda nem começou)
    expect(shiftWeek(weekStartOf('2026-12-06'), -1)).toBe('2026-12-13');
  });
});

describe('weekdayIndex e weekStreak (Módulo Coach)', () => {
  it('domingo = 0, sábado = 6', () => {
    expect(weekdayIndex('2026-12-06')).toBe(0);
    expect(weekdayIndex('2026-12-12')).toBe(6);
  });
  it('conta semanas seguidas; a semana atual sem treino não quebra', () => {
    // hoje: sexta 2026-12-11 (semana de 6/12)
    expect(weekStreak(['2026-12-08', '2026-12-01', '2026-11-23'], '2026-12-11')).toBe(3);
    expect(weekStreak(['2026-12-01', '2026-11-23'], '2026-12-11')).toBe(2);
    expect(weekStreak(['2026-11-23'], '2026-12-11')).toBe(0);
    expect(weekStreak([], '2026-12-11')).toBe(0);
  });
});

describe('planningWeekStart (R60)', () => {
  it('domingo e segunda: a semana em curso; terça a sábado: a seguinte', () => {
    expect(planningWeekStart('2026-12-27')).toBe('2026-12-27'); // domingo
    expect(planningWeekStart('2026-12-28')).toBe('2026-12-27'); // segunda
    expect(planningWeekStart('2026-12-29')).toBe('2027-01-03'); // terça
    expect(planningWeekStart('2027-01-02')).toBe('2027-01-03'); // sábado
  });
});

describe('upcomingWeekStart (fecho semanal do coach)', () => {
  it('ao domingo é a semana que começa nesse dia', () => {
    expect(upcomingWeekStart('2026-12-13')).toBe('2026-12-13');
  });
  it('nos outros dias é a semana seguinte', () => {
    expect(upcomingWeekStart('2026-12-14')).toBe('2026-12-20');
    expect(upcomingWeekStart('2026-12-19')).toBe('2026-12-20');
  });
});

describe('reportWeekStart (R34)', () => {
  it('de segunda a sábado é a semana em curso', () => {
    expect(reportWeekStart('2026-12-22')).toBe('2026-12-20'); // terça
    expect(reportWeekStart('2026-12-26')).toBe('2026-12-20'); // sábado
  });
  it('ao domingo é a semana que acabou', () => {
    expect(reportWeekStart('2026-12-27')).toBe('2026-12-20');
  });
  it('sabe se a semana ainda decorre', () => {
    expect(weekInProgress('2026-12-20', '2026-12-22')).toBe(true);
    expect(weekInProgress('2026-12-20', '2026-12-26')).toBe(true);
    expect(weekInProgress('2026-12-20', '2026-12-27')).toBe(false);
  });
});
