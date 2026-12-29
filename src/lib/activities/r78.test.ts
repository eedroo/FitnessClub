import { describe, expect, it } from 'vitest';
import { recentDayKind, recentTypes } from './recent';
import { activityPace, compareActivity } from './compare';

describe('feitas há pouco', () => {
  it('até três tipos, sem repetir, pela ordem mais recente', () => {
    const rows = [
      { type: 'running', date: '2026-12-26', durationSec: 1980 },
      { type: 'running', date: '2026-12-24', durationSec: 1800 },
      { type: 'padel', date: '2026-12-12', durationSec: 5400 },
      { type: 'yoga', date: '2026-12-06', durationSec: 2400 },
      { type: 'pool_swim', date: '2026-12-01', durationSec: 2400 },
    ] as const;
    expect(recentTypes([...rows]).map((r) => [r.type, r.durationSec])).toEqual([
      ['running', 1980],
      ['padel', 5400],
      ['yoga', 2400],
    ]);
    expect(recentTypes([])).toEqual([]);
  });
  it('o dia: hoje, ontem, dia da semana até 6 dias, depois a data', () => {
    expect(recentDayKind('2026-12-29', '2026-12-29')).toBe('today');
    expect(recentDayKind('2026-12-28', '2026-12-29')).toBe('yesterday');
    expect(recentDayKind('2026-12-23', '2026-12-29')).toBe('weekday');
    expect(recentDayKind('2026-12-22', '2026-12-29')).toBe('date');
  });
});

describe('ritmo', () => {
  it('min/km a partir do tempo e da distância; km/h na bicicleta', () => {
    expect(activityPace({ type: 'running', durationSec: 35 * 60, distanceMeters: 6200 })).toEqual({ kind: 'minPerKm', secPerKm: 339 }); // 5:39
    expect(activityPace({ type: 'cycling', durationSec: 3600, distanceMeters: 25300 })).toEqual({ kind: 'kmh', kmh: 25.3 });
    expect(activityPace({ type: 'running', durationSec: 600, distanceMeters: null })).toBeNull();
    expect(activityPace({ type: 'yoga', durationSec: 600, distanceMeters: 0 })).toBeNull();
  });
});

describe('comparação com a anterior do mesmo tipo', () => {
  const cur = { type: 'running' as const, durationSec: 35 * 60, distanceMeters: 6200, effort: 6 };
  it('primeira vez (sem anterior) ou tipo diferente: sem comparação', () => {
    expect(compareActivity(cur, null)).toBeNull();
    expect(compareActivity(cur, { ...cur, type: 'walking' })).toBeNull();
  });
  it('mais tempo e distância com percentagem; ritmo mais rápido; esforço igual', () => {
    const c = compareActivity(cur, { type: 'running', durationSec: 33 * 60, distanceMeters: 5600, effort: 6 })!;
    expect(c.time).toEqual({ trend: 'more', diff: 120, pct: 6.1 });
    expect(c.distance).toEqual({ trend: 'more', diff: 600, pct: 10.7 });
    expect(c.pace).toMatchObject({ kind: 'minPerKm', trend: 'less', faster: true, diff: 15 });
    expect(c.effort).toEqual({ trend: 'same', diff: 0, pct: null });
  });
  it('mais lento e menos tempo são só «menos»/«mais lento», sem erro; números em falta não comparam', () => {
    const c = compareActivity({ ...cur, durationSec: 30 * 60, distanceMeters: 4000, effort: null }, { type: 'running', durationSec: 33 * 60, distanceMeters: 5600, effort: 6 })!;
    expect(c.time?.trend).toBe('less');
    expect(c.pace?.faster).toBe(false);
    expect(c.effort).toBeNull();
    const bike = compareActivity({ type: 'cycling', durationSec: 3600, distanceMeters: 30000, effort: null }, { type: 'cycling', durationSec: 3600, distanceMeters: 25000, effort: null })!;
    expect(bike.pace).toMatchObject({ kind: 'kmh', trend: 'more', faster: true, diff: 5 });
  });
});
