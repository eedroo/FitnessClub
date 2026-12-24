import { describe, expect, it } from 'vitest';
import { itemActions, programActions, workoutActions, workoutMinutes, workoutSummary } from './open-views';

const s = (min: number) => ({ startedAt: new Date('2026-12-20T10:00:00Z'), endedAt: new Date(Date.parse('2026-12-20T10:00:00Z') + min * 60_000) });

describe('workoutMinutes', () => {
  it('sem sessões: não aparece', () => expect(workoutMinutes([])).toBeNull());
  it('uma sessão: o tempo dela', () => expect(workoutMinutes([s(47)])).toBe(47));
  it('três sessões: a mediana (não a média)', () => expect(workoutMinutes([s(52), s(90), s(48)])).toBe(52));
  it('só as últimas três contam; sessões sem fim ficam de fora', () => {
    expect(workoutMinutes([s(40), s(42), s(44), s(200)])).toBe(42);
    expect(workoutMinutes([{ startedAt: new Date(), endedAt: null }])).toBeNull();
  });
});

describe('workoutSummary', () => {
  it('soma as séries; sem nº de séries conta uma', () => expect(workoutSummary([{ targetSets: 3 }, { targetSets: 4 }, { targetSets: null }])).toEqual({ exercises: 3, sets: 8 }));
});

describe('ações escondidas num programa do coach', () => {
  it('programa do coach: o aluno não tem menu', () => {
    expect(programActions({ readOnly: true, workouts: 3 })).toEqual([]);
    expect(workoutActions({ readOnly: true, items: 6 })).toEqual([]);
  });
  it('programa próprio: editar, reordenar e arquivar', () => {
    expect(programActions({ readOnly: false, workouts: 3 })).toEqual(['edit', 'reorder', 'archive']);
    expect(programActions({ readOnly: false, workouts: 1 })).toEqual(['edit', 'archive']);
    expect(workoutActions({ readOnly: false, items: 2 })).toEqual(['reorder', 'edit', 'archive']);
  });
  it('exercício: o dono edita, troca e remove; o aluno só pede ou muda a troca; sem trocas, nada', () => {
    expect(itemActions({ readOnly: false, canSwap: false, pendingSwap: null })).toEqual(['editTarget', 'replace', 'remove']);
    expect(itemActions({ readOnly: true, canSwap: true, pendingSwap: null })).toEqual(['requestSwap']);
    expect(itemActions({ readOnly: true, canSwap: true, pendingSwap: 'Leg press' })).toEqual(['changeSwap']);
    expect(itemActions({ readOnly: true, canSwap: false, pendingSwap: null })).toEqual([]);
  });
});
