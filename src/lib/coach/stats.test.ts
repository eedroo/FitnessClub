import { describe, expect, it } from 'vitest';
import { sortAndFilter, studentStats } from './stats';

// Hoje: sexta, 2026-12-11 (semana começa no domingo 2026-12-06).
const base = { today: '2026-12-11', since: '2026-10-01', plannedDays: [1, 3, 5], alertDays: 4, dropPct: 50 };

describe('indicadores do aluno', () => {
  it('último treino, semana, média, sequência, dia planeado', () => {
    const s = studentStats({ ...base, days: ['2026-12-11', '2026-12-08', '2026-12-02', '2026-12-01', '2026-11-25', '2026-11-18', '2026-11-11'] });
    expect(s.lastDate).toBe('2026-12-11');
    expect(s.trainedToday).toBe(true);
    expect(s.plannedToday).toBe(true); // sexta = 5
    expect(s.thisWeek).toBe(2);
    expect(s.lastWeek).toBe(2);
    expect(s.perWeek).toBe(1.3); // (2+1+1+1)/4 = 1.25
    expect(s.streak).toBe(5);
    expect(s.alerts).toEqual([]);
  });
  it('alerta sem treinar há N dias e queda nos treinos', () => {
    const s = studentStats({ ...base, days: ['2026-11-26', '2026-11-25', '2026-11-24', '2026-11-19', '2026-11-18', '2026-11-12', '2026-11-11'] });
    expect(s.daysSince).toBe(15);
    expect(s.alerts).toEqual(['inactive', 'drop']);
  });
  it('quem nunca treinou conta desde o início do vínculo', () => {
    const s = studentStats({ ...base, since: '2026-12-09', days: [] });
    expect(s.daysSince).toBe(2);
    expect(s.alerts).toEqual([]);
    expect(studentStats({ ...base, since: '2026-12-01', days: [] }).alerts).toEqual(['inactive']);
  });
});

describe('ordenar e filtrar alunos', () => {
  const mk = (name: string, days: string[]) => ({ name, stats: studentStats({ ...base, days }) });
  const rows = [mk('Bia', ['2026-12-10']), mk('Ana', ['2026-11-20']), mk('Caio', ['2026-12-11', '2026-12-04'])];
  it('por alertas primeiro e filtro só com alertas', () => {
    expect(sortAndFilter(rows, 'alerts', 'all')[0]?.name).toBe('Ana');
    expect(sortAndFilter(rows, 'alerts', 'alerts').map((r) => r.name)).toEqual(['Ana']);
  });
  it('por último treino e por nome', () => {
    expect(sortAndFilter(rows, 'last', 'all').map((r) => r.name)).toEqual(['Caio', 'Bia', 'Ana']);
    expect(sortAndFilter(rows, 'name', 'all').map((r) => r.name)).toEqual(['Ana', 'Bia', 'Caio']);
  });
});
