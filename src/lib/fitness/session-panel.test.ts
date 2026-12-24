import { describe, expect, it } from 'vitest';
import { canSave, compareRows, panelCompare, restFace, type PanelExercise } from './session-panel';

const T0 = Date.parse('2026-12-24T10:00:00Z');
const at = (sec: number) => new Date(T0 + sec * 1000).toISOString();

describe('restFace', () => {
  it('sem descanso: o tempo previsto', () => expect(restFace(null, T0, 120)).toEqual({ kind: 'idle', planned: 120 }));
  it('a contar: o que falta e a barra', () => {
    const f = restFace({ endsAt: at(84), total: 120, exerciseId: 'a' }, T0, 120);
    expect(f).toMatchObject({ kind: 'counting', left: 84, total: 120 });
    expect(f.kind === 'counting' && f.frac).toBeCloseTo(0.3);
  });
  it('terminado', () => expect(restFace({ endsAt: at(0), total: 120, exerciseId: 'a' }, T0, 120)).toEqual({ kind: 'ended', total: 120 }));
  it('reabrir a app a meio do descanso: o tempo vem do endsAt guardado, não recomeça', () => {
    const rest = { endsAt: at(120), total: 120, exerciseId: 'a' };
    expect(restFace(rest, T0 + 75_000, 120)).toMatchObject({ kind: 'counting', left: 45 });
  });
});

const legpress: PanelExercise = {
  id: 'lp',
  name: 'Leg press',
  measure: 'REPS_WEIGHT',
  done: [{ reps: 12, weightGrams: 160000 }, { reps: 11, weightGrams: 160000 }],
  last: { date: '2026-12-17', sets: [{ reps: 11, weightGrams: 160000 }, { reps: 11, weightGrams: 160000 }, { reps: 11, weightGrams: 160000 }] },
};

describe('compareRows', () => {
  it('carga: séries, volume, repetições e kg por rep, por esta ordem; sem mudança = igual', () => {
    const r = compareRows('REPS_WEIGHT', legpress.done, legpress.last!.sets)!;
    expect(r.map((x) => x.key)).toEqual(['sets', 'volume', 'reps', 'kgPerRep']);
    expect(r[0]).toMatchObject({ value: 2, same: true });
    expect(r[1]).toMatchObject({ value: 3680000, delta: 160000, same: false });
    expect(r[2]).toMatchObject({ value: 23, delta: 1 });
    expect(r[3]).toMatchObject({ value: 160000, same: true });
  });
  it('só com peso do corpo: séries e repetições', () => {
    expect(compareRows('REPS', [{ reps: 10 }], [{ reps: 8 }, { reps: 8 }])!.map((x) => [x.key, x.delta])).toEqual([['sets', 0], ['reps', 2]]);
  });
  it('por tempo: séries, total e por série', () => {
    const r = compareRows('DURATION', [{ durationSec: 45 }, { durationSec: 40 }], [{ durationSec: 40 }, { durationSec: 40 }])!;
    expect(r.map((x) => [x.key, x.value, x.delta])).toEqual([['sets', 2, 0], ['totalSec', 85, 5], ['secPerSet', 43, 3]]);
  });
});

describe('panelCompare', () => {
  it('antes da primeira série: as séries da última vez', () => {
    expect(panelCompare({ current: { ...legpress, done: [] }, resting: null, counting: false })).toMatchObject({ kind: 'last', date: '2026-12-17', name: null });
  });
  it('sem histórico: primeira vez', () => {
    expect(panelCompare({ current: { ...legpress, last: null }, resting: null, counting: false })).toEqual({ kind: 'first', name: null });
  });
  it('a meio do exercício: a comparação das mesmas séries', () => {
    expect(panelCompare({ current: legpress, resting: legpress, counting: true })).toMatchObject({ kind: 'compare', name: null });
  });
  it('descanso depois da última série: compara o exercício que acabou e diz o nome; depois passa ao novo', () => {
    const next: PanelExercise = { id: 'mf', name: 'Mesa flexora', measure: 'REPS_WEIGHT', done: [], last: { date: '2026-12-17', sets: [{ reps: 10, weightGrams: 45000 }] } };
    expect(panelCompare({ current: next, resting: legpress, counting: true })).toMatchObject({ kind: 'compare', name: 'Leg press' });
    expect(panelCompare({ current: next, resting: legpress, counting: false })).toMatchObject({ kind: 'last', name: null });
  });
});

describe('canSave (toque duplo)', () => {
  it('primeiro toque grava; outro toque no mesmo segundo é ignorado; depois de 1 s volta a gravar', () => {
    expect(canSave(null, T0)).toBe(true);
    expect(canSave(T0, T0 + 300)).toBe(false);
    expect(canSave(T0, T0 + 999)).toBe(false);
    expect(canSave(T0, T0 + 1000)).toBe(true);
  });
});
