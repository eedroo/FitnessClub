/**
 * R72 — Biblioteca de exercícios e seletor (puro, testado): «Feitos há pouco», opções dos filtros, grupos do seletor
 * sem repetidos e a ordem da escolha múltipla. A pesquisa continua a ser `searchExercises` (`library.ts`).
 */
import type { DateISO } from '@/lib/dates';
import { searchExercises } from './library';
import type { ExerciseView } from './types';

export interface RecentRow {
  exerciseId: string;
  date: DateISO;
  weightGrams: number | null;
  reps: number | null;
  durationSec: number | null;
}

export type RecentBest = { kind: 'weight'; grams: number; reps: number | null } | { kind: 'reps'; reps: number } | { kind: 'time'; sec: number } | null;

/** Até `n` exercícios das últimas sessões (já vêm do mais recente para o mais antigo), sem repetir e só os que existem. */
export function pickRecent(rows: RecentRow[], usable: Set<string>, n = 5): RecentRow[] {
  const seen = new Set<string>();
  const out: RecentRow[] = [];
  for (const r of rows) {
    if (seen.has(r.exerciseId) || !usable.has(r.exerciseId)) continue;
    seen.add(r.exerciseId);
    out.push(r);
    if (out.length === n) break;
  }
  return out;
}

/** O melhor dessa sessão conforme o exercício se regista: carga (com as reps), reps ou tempo. */
export function recentBest(r: RecentRow, measure: ExerciseView['measure']): RecentBest {
  if (measure === 'DURATION') return r.durationSec ? { kind: 'time', sec: r.durationSec } : null;
  if (measure === 'REPS_WEIGHT' && r.weightGrams) return { kind: 'weight', grams: r.weightGrams, reps: r.reps };
  return r.reps ? { kind: 'reps', reps: r.reps } : null;
}

export interface ExerciseFilters {
  muscle: string;
  equipment: string;
  category: string;
}
export const NO_FILTERS: ExerciseFilters = { muscle: '', equipment: '', category: '' };
export type FilterKey = keyof ExerciseFilters;

export const hasFilters = (f: ExerciseFilters) => !!(f.muscle || f.equipment || f.category);

export function applyFilters(list: ExerciseView[], query: string, f: ExerciseFilters): ExerciseView[] {
  return searchExercises(list, query, { muscle: f.muscle || undefined, equipment: f.equipment || undefined, category: f.category || undefined });
}

/** As opções de um filtro: só os valores que existem na lista (como antes), por ordem. */
export function filterOptions(list: ExerciseView[], key: FilterKey): string[] {
  const values = key === 'muscle' ? list.flatMap((e) => e.primaryMuscles) : key === 'equipment' ? list.map((e) => e.equipment ?? 'none') : list.map((e) => e.category);
  return [...new Set(values)].sort();
}

export const mineFirst = (list: ExerciseView[]) => [...list.filter((e) => e.source === 'CUSTOM'), ...list.filter((e) => e.source !== 'CUSTOM')];

export type PickerGroup = { key: 'mine' | 'recent' | 'library' | 'results'; items: ExerciseView[] };

/**
 * Grupos do seletor: os meus, feitos há pouco, biblioteca, cada exercício uma só vez. Com pesquisa ou filtros, uma
 * lista só, com os meus primeiro. `recentIds` vazio (o coach a escolher para um aluno) não mostra «Feitos há pouco».
 */
export function pickerGroups(all: ExerciseView[], recentIds: string[], query: string, f: ExerciseFilters): PickerGroup[] {
  if (query.trim() || hasFilters(f)) return [{ key: 'results', items: mineFirst(applyFilters(all, query, f)) }];
  const mine = all.filter((e) => e.source === 'CUSTOM');
  const taken = new Set(mine.map((e) => e.id));
  const byId = new Map(all.map((e) => [e.id, e]));
  const recent = recentIds.map((id) => byId.get(id)).filter((e): e is ExerciseView => !!e && !taken.has(e.id));
  for (const e of recent) taken.add(e.id);
  const library = all.filter((e) => !taken.has(e.id));
  return (
    [
      { key: 'mine', items: mine },
      { key: 'recent', items: recent },
      { key: 'library', items: library },
    ] as PickerGroup[]
  ).filter((g) => g.items.length > 0);
}

/** Escolha: múltipla junta no fim (a ordem é a de entrada) ou tira; simples troca. */
export function toggleOrdered(selected: string[], id: string, multiple: boolean): string[] {
  if (selected.includes(id)) return selected.filter((x) => x !== id);
  return multiple ? [...selected, id] : [id];
}
