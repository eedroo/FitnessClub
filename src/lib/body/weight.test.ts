import { describe, expect, it } from 'vitest';
import { goalStatus, last7Average, rangeBounds, rollingAverage, weekAverage, weeklyAverages } from './weight';

const pts = (xs: [string, number][]) => xs.map(([date, grams]) => ({ date, grams }));

describe('médias', () => {
  it('weekAverage (domingo a sábado)', () => {
    const p = pts([['2026-10-18', 76000], ['2026-10-20', 76400], ['2026-10-24', 76800], ['2026-10-25', 90000]]);
    expect(weekAverage(p, '2026-10-18')).toBe(76400);
    expect(weekAverage([], '2026-10-18')).toBeNull();
  });

  it('last7Average: janela móvel que não zera ao domingo', () => {
    // sábado 5 dez e domingo 6 dez: no domingo a média continua a contar os 6 dias anteriores
    const p = pts([['2026-11-29', 78600], ['2026-12-01', 79000], ['2026-12-03', 78500], ['2026-12-05', 79200], ['2026-12-06', 78700]]);
    expect(last7Average(p, '2026-12-06')).toBe(Math.round((79000 + 78500 + 79200 + 78700) / 4));
    expect(last7Average(p, '2026-12-05')).toBe(Math.round((78600 + 79000 + 78500 + 79200) / 4));
    expect(last7Average(p, '2026-11-28')).toBeNull();
  });

  it('weeklyAverages cobre as semanas do intervalo', () => {
    const p = pts([['2026-10-12', 77000], ['2026-10-20', 76000]]);
    expect(weeklyAverages(p, '2026-10-11', '2026-10-24')).toEqual([
      { weekStart: '2026-10-11', avgGrams: 77000, count: 1 },
      { weekStart: '2026-10-18', avgGrams: 76000, count: 1 },
    ]);
  });

  it('rollingAverage usa só os dias com dados dentro da janela', () => {
    const p = pts([['2026-10-01', 80000], ['2026-10-05', 78000], ['2026-10-09', 76000]]);
    expect(rollingAverage(p).map((x) => x.grams)).toEqual([80000, 79000, 77000]);
  });

  it('rangeBounds', () => {
    expect(rangeBounds('6M', '2026-10-25')).toEqual({ from: '2026-04-26', to: '2026-10-25' });
    expect(rangeBounds('W', '2026-10-25')).toEqual({ from: '2026-10-19', to: '2026-10-25' });
    expect(rangeBounds('M', '2026-10-25').from).toBe('2026-09-26');
    expect(rangeBounds('Y', '2026-10-25').from).toBe('2025-10-26');
  });
});

describe('goalStatus', () => {
  const gain = { direction: 'GAIN' as const, weeklyRateGrams: 250, targetGrams: null };
  it('ganhar 250 g/semana', () => {
    expect(goalStatus(gain, 76300, 76000).status).toBe('on-track');
    expect(goalStatus(gain, 76600, 76000).status).toBe('above');
    expect(goalStatus(gain, 75900, 76000).status).toBe('below');
  });
  it('manter ± 250 g', () => {
    expect(goalStatus({ direction: 'MAINTAIN', weeklyRateGrams: 0, targetGrams: null }, 76200, 76000).status).toBe('on-track');
  });
  it('sem a média anterior', () => {
    expect(goalStatus(gain, 76000, null).status).toBe('not-enough-data');
  });
  it('ritmo por definir pelo coach', () => {
    const s = goalStatus({ direction: 'LOSE', weeklyRateGrams: null, targetGrams: 70000 }, 76000, 76400);
    expect(s).toMatchObject({ status: 'pending', weeklyDeltaGrams: -400, toTargetGrams: -6000, weeksToTarget: null });
  });
  it('semanas até ao alvo', () => {
    const s = goalStatus({ ...gain, targetGrams: 78000 }, 76000, 75800);
    expect(s.toTargetGrams).toBe(2000);
    expect(s.weeksToTarget).toBe(8);
  });
});
