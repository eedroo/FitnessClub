import type { ProgressionSuggestion } from './progression';
import { compareWithPrevious, summarize, type Comparison, type SessionExerciseSummary } from './progress';
import { focusExercise } from './session';

/**
 * Sessão guiada (puro, testado): um exercício de cada vez. Texto da sugestão por série, comparação só com as mesmas
 * séries da última vez, a seta de cada série, o passo seguinte e a ordem quando se salta um exercício.
 */

type SetVals = { reps?: number | null; weightGrams?: number | null; durationSec?: number | null };

/** O que o bloco da sugestão diz nesta série: título (a mudança do dia) e o que fazer agora. Chaves de `fitness.guided.suggest`. */
export type SuggestionText =
  | { title: 'addRep'; body: 'here'; reps: number; others: number | null }
  | { title: 'addRep'; body: 'later'; set: number; reps: number }
  | { title: 'addRep'; body: 'done'; set: number; reps: number }
  | { title: 'addRep'; body: 'missed'; reps: number }
  | { title: 'addWeight'; body: 'weight'; weightGrams: number; reps: number }
  | { title: 'complete'; body: 'reps'; sets: number; reps: number }
  | { title: 'top'; body: 'addLoad' };

/**
 * Texto da sugestão para a série `index` (0 = 1.ª), com as séries já feitas hoje. A app soma UMA repetição por sessão,
 * numa só série: o texto diz em que série acontece e, nas outras, que se mantém. Ex.: última vez 11, 11, 11; hoje
 * 12, 11, 11 → 1.ª «12 nesta série, 11 nas outras»; 2.ª «Já está, na 1.ª série. Agora mantém 11» (só se a 1.ª chegou
 * às 12; se não chegou, a rep fica para a próxima vez). Sem sugestão, ou numa série a mais, não há bloco.
 */
export function suggestionText(s: ProgressionSuggestion | null, index: number, done: SetVals[], last: SetVals[] | null): SuggestionText | null {
  const cur = s?.sets[index];
  if (!s || !cur) return null;
  if (s.kind === 'add-weight') return { title: 'addWeight', body: 'weight', weightGrams: cur.weightGrams ?? 0, reps: cur.reps };
  if (s.kind === 'complete-sets') return { title: 'complete', body: 'reps', sets: s.sets.length, reps: cur.reps };
  if (s.kind === 'top-of-range') return { title: 'top', body: 'addLoad' };
  // Mais uma rep: a série que sobe é a única que difere da última vez.
  const bump = Math.max(0, s.sets.findIndex((x, k) => x.reps !== (last?.[k]?.reps ?? x.reps)));
  if (bump === index) {
    const others = s.sets.filter((_, k) => k !== index).map((x) => x.reps);
    return { title: 'addRep', body: 'here', reps: cur.reps, others: others.length && others.every((r) => r === others[0]) ? others[0]! : null };
  }
  if (bump > index) return { title: 'addRep', body: 'later', set: bump + 1, reps: cur.reps };
  const reached = (done[bump]?.reps ?? 0) >= s.sets[bump]!.reps;
  return reached ? { title: 'addRep', body: 'done', set: bump + 1, reps: cur.reps } : { title: 'addRep', body: 'missed', reps: cur.reps };
}

/**
 * Comparação com a última vez só com as mesmas séries: com 2 feitas hoje, as 2 primeiras da última vez. (Comparar com a
 * sessão inteira mostrava sempre uma descida a meio do exercício.)
 */
export function sameSetsComparison(done: SetVals[], last: SetVals[] | null): Record<keyof SessionExerciseSummary, Comparison | null> | null {
  if (!done.length || !last?.length) return null;
  const clean = (x: SetVals) => ({ reps: x.reps ?? undefined, weightGrams: x.weightGrams ?? undefined, durationSec: x.durationSec ?? undefined });
  return compareWithPrevious(summarize(done.map(clean)), summarize(last.slice(0, done.length).map(clean)));
}

/** Seta de uma série feita contra a mesma série da última vez: a carga se mudou; senão as reps (ou o tempo). */
export type SetDelta = { kind: 'kg' | 'reps' | 'sec'; delta: number } | null;

export function setDelta(set: SetVals, last: SetVals | undefined): SetDelta {
  if (!last) return null;
  const w = (set.weightGrams ?? 0) - (last.weightGrams ?? 0);
  if (w && set.weightGrams != null && last.weightGrams != null) return { kind: 'kg', delta: w };
  if (set.durationSec != null || last.durationSec != null) {
    const d = (set.durationSec ?? 0) - (last.durationSec ?? 0);
    return d ? { kind: 'sec', delta: d } : null;
  }
  const r = (set.reps ?? 0) - (last.reps ?? 0);
  return r ? { kind: 'reps', delta: r } : null;
}

export interface GuidedItem {
  id: string;
  targetSets: number | null;
  done: number;
}

/**
 * Exercício no ecrã: o escolhido em «Ver tudo» (até se guardar uma série) ou o de `focusExercise`. Ao guardar num
 * exercício escolhido fora de ordem, a ordem segue a partir dele e os que ficaram para trás voltam no fim.
 */
export function guidedFocus(items: GuidedItem[], lastId: string | null, picked: string | null): string | null {
  if (picked && items.some((i) => i.id === picked)) return picked;
  return focusExercise(items, lastId);
}

/** Depois de guardar uma série em `savedId` (contagens já com ela): mais uma série, outro exercício ou terminar. */
export function nextStep(items: GuidedItem[], savedId: string): { kind: 'set' } | { kind: 'exercise'; id: string } | { kind: 'finish' } {
  const next = focusExercise(items, savedId);
  const saved = items.find((i) => i.id === savedId);
  // Exercício sem número de séries (treino livre): fica nele; passa-se ao seguinte à mão.
  if (saved && saved.targetSets == null) return { kind: 'set' };
  if (next === savedId) return { kind: 'set' };
  if (next) return { kind: 'exercise', id: next };
  return { kind: 'finish' };
}

/** Estado de cada exercício (traços do progresso e «Ver tudo»). */
export function itemState(i: GuidedItem, current: string | null): 'done' | 'current' | 'partial' | 'todo' {
  if (i.id === current) return 'current';
  if (i.targetSets != null ? i.done >= i.targetSets : i.done > 0) return 'done';
  return i.done > 0 ? 'partial' : 'todo';
}
