import type { ExerciseMeasure } from '@prisma/client';
import { sameSetsComparison } from './guided';
import type { Comparison } from './progress';

/**
 * R51 — Painel da sessão (descanso e comparação no mesmo espaço do ecrã da série). Puro e testado: o estado da face do
 * descanso, o que a face da comparação mostra e a guarda contra o toque duplo em «Guardar série».
 */

type SetVals = { reps?: number | null; weightGrams?: number | null; durationSec?: number | null };
export type PanelRest = { endsAt: string; total: number; exerciseId: string | null } | null;

export type RestFace =
  | { kind: 'idle'; planned: number }
  | { kind: 'counting'; left: number; total: number; frac: number }
  | { kind: 'ended'; total: number };

/** Face 1: sem descanso (o tempo previsto, apagado), a contar (do `endsAt` do servidor ou da fila) ou terminado. */
export function restFace(rest: PanelRest, now: number, plannedSec: number): RestFace {
  if (!rest) return { kind: 'idle', planned: plannedSec };
  const left = Math.max(0, Math.ceil((new Date(rest.endsAt).getTime() - now) / 1000));
  if (left === 0) return { kind: 'ended', total: rest.total };
  return { kind: 'counting', left, total: rest.total, frac: rest.total > 0 ? Math.min(1, Math.max(0, 1 - left / rest.total)) : 1 };
}

export interface PanelExercise {
  id: string;
  name: string;
  measure: ExerciseMeasure;
  done: SetVals[];
  last: { date: string; sets: SetVals[] } | null;
}

export type CompareRowKey = 'sets' | 'volume' | 'reps' | 'kgPerRep' | 'totalSec' | 'secPerSet';
export interface CompareRow {
  key: CompareRowKey;
  value: number;
  delta: number;
  pct: number | null;
  /** Sem mudança: escreve «igual» em vez de «▲ 0 (0 %)». */
  same: boolean;
}

export type PanelCompare =
  | { kind: 'compare'; name: string | null; rows: CompareRow[] }
  | { kind: 'last'; name: string | null; sets: SetVals[]; date: string }
  | { kind: 'first'; name: string | null };

const row = (key: CompareRowKey, c: Comparison | null): CompareRow | null => (c ? { key, value: c.value, delta: c.delta, pct: c.pct, same: c.delta === 0 } : null);
const cmp = (v: number, p: number): Comparison => ({ value: v, delta: v - p, pct: p === 0 ? null : Math.round(((v - p) / p) * 1000) / 10 });

/** Linhas da comparação só com as mesmas séries, conforme o tipo: carga (séries, volume, reps, kg/rep), peso do corpo (séries, reps), tempo (séries, total, por série). */
export function compareRows(measure: ExerciseMeasure, done: SetVals[], last: SetVals[] | null): CompareRow[] | null {
  if (!done.length || !last?.length) return null;
  if (measure === 'DURATION') {
    const prev = last.slice(0, done.length);
    const sum = (xs: SetVals[]) => xs.reduce((n, s) => n + (s.durationSec ?? 0), 0);
    const a = sum(done);
    const b = sum(prev);
    return [
      row('sets', cmp(done.length, prev.length)),
      row('totalSec', cmp(a, b)),
      row('secPerSet', cmp(Math.round(a / done.length), Math.round(b / prev.length))),
    ].filter((r): r is CompareRow => !!r);
  }
  const c = sameSetsComparison(done, last);
  if (!c) return null;
  const rows = measure === 'REPS_WEIGHT'
    ? [row('sets', c.sets), row('volume', c.volumeGrams), row('reps', c.reps), row('kgPerRep', c.avgWeightPerRepGrams)]
    : [row('sets', c.sets), row('reps', c.reps)];
  return rows.filter((r): r is CompareRow => !!r);
}

/**
 * Face 2: com o descanso a contar depois da última série de um exercício, o ecrã já mostra o seguinte, mas compara o
 * que acabou (e diz o nome). Antes da primeira série, as séries da última vez; sem histórico, «Primeira vez».
 */
export function panelCompare(i: { current: PanelExercise | null; resting: PanelExercise | null; counting: boolean }): PanelCompare | null {
  const other = i.counting && i.resting && i.resting.id !== i.current?.id;
  const ex = other ? i.resting : i.current;
  if (!ex) return null;
  const name = other ? ex.name : null;
  if (!ex.last?.sets.length) return { kind: 'first', name };
  if (!ex.done.length) return { kind: 'last', name, sets: ex.last.sets, date: ex.last.date };
  const rows = compareRows(ex.measure, ex.done, ex.last.sets);
  return rows ? { kind: 'compare', name, rows } : { kind: 'first', name };
}

/**
 * «Última vez» antes da primeira série: com a mesma carga em todas, as reps e a carga uma vez («11 · 11 · 11», «160
 * kg»); com cargas diferentes, a carga de cada série («18 × 16 · 25 × 10 · 25 × 10»), para não enganar; sem carga, só reps ou tempo.
 */
export type LastTimeLine =
  | { kind: 'same'; sets: SetVals[]; weightGrams: number }
  | { kind: 'perSet'; sets: { reps: number; weightGrams: number | null }[] }
  | { kind: 'plain'; sets: SetVals[] };

export function lastTimeLine(sets: SetVals[]): LastTimeLine {
  const loads = sets.map((s) => s.weightGrams ?? null);
  if (loads.every((w) => w == null)) return { kind: 'plain', sets };
  if (loads.every((w) => w === loads[0])) return { kind: 'same', sets, weightGrams: loads[0]! };
  return { kind: 'perSet', sets: sets.map((s) => ({ reps: s.reps ?? 0, weightGrams: s.weightGrams ?? null })) };
}

/** Toque duplo: depois de guardar, ignora novos toques durante 1 s (o botão fica sempre debaixo do dedo). */
export const SAVE_GUARD_MS = 1000;
export function canSave(lastSavedAt: number | null, now: number): boolean {
  return lastSavedAt == null || now - lastSavedAt >= SAVE_GUARD_MS;
}
