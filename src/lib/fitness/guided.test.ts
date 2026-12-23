import { describe, expect, it } from 'vitest';
import { suggestProgression } from './progression';
import { guidedFocus, itemState, nextStep, sameSetsComparison, setDelta, suggestionText } from './guided';

const target = { sets: 3, repsMin: 8, repsMax: 12 };
const at = (reps: number[], kg = 160) => reps.map((r) => ({ reps: r, weightGrams: kg * 1000, durationSec: null }));
const sugg = (last: number[], kg = 160) =>
  suggestProgression({ measure: 'REPS_WEIGHT', equipment: 'machine', last: { date: '2026-12-16', sets: at(last, kg) }, target });

describe('suggestionText: mais uma rep, série a série', () => {
  // Última vez 11, 11, 11 → hoje 12, 11, 11.
  const s = sugg([11, 11, 11]);
  const last = at([11, 11, 11]);
  it('a app sugere 12, 11, 11 (uma rep, numa só série)', () => expect(s?.sets.map((x) => x.reps)).toEqual([12, 11, 11]));
  it('1.ª série: 12 nesta, 11 nas outras', () => {
    expect(suggestionText(s, 0, [], last)).toEqual({ title: 'addRep', body: 'here', reps: 12, others: 11 });
  });
  it('2.ª série com a 1.ª nas 12: «Já está, na 1.ª série. Agora mantém 11»', () => {
    expect(suggestionText(s, 1, at([12]), last)).toEqual({ title: 'addRep', body: 'done', set: 1, reps: 11 });
  });
  it('2.ª série sem a 1.ª chegar às 12: não diz «Já está»', () => {
    expect(suggestionText(s, 1, at([11]), last)).toEqual({ title: 'addRep', body: 'missed', reps: 11 });
  });
  it('a rep calha numa série mais à frente: diz em qual e manda manter', () => {
    // 12, 11, 11 → 12, 12, 11: na 1.ª, «na 2.ª série; agora mantém 12».
    const s2 = sugg([12, 11, 11]);
    expect(s2?.sets.map((x) => x.reps)).toEqual([12, 12, 11]);
    expect(suggestionText(s2, 0, [], at([12, 11, 11]))).toEqual({ title: 'addRep', body: 'later', set: 2, reps: 12 });
    // Na série que sobe, as outras não são todas iguais: sem «nas outras».
    expect(suggestionText(s2, 1, at([12]), at([12, 11, 11]))).toEqual({ title: 'addRep', body: 'here', reps: 12, others: null });
  });
  it('série a mais (além das sugeridas) ou sem histórico: sem bloco', () => {
    expect(suggestionText(s, 3, at([12, 11, 11]), last)).toBeNull();
    expect(suggestionText(null, 0, [], null)).toBeNull();
  });
});

describe('suggestionText: outros casos', () => {
  it('topo da faixa com carga: aumentar a carga, reps ao mínimo', () => {
    expect(suggestionText(sugg([12, 12, 12], 50), 0, [], at([12, 12, 12], 50))).toEqual({ title: 'addWeight', body: 'weight', weightGrams: 52500, reps: 8 });
  });
  it('ficaram séries por fazer: completar as séries', () => {
    expect(suggestionText(sugg([10, 9]), 2, at([10, 9]), at([10, 9]))).toEqual({ title: 'complete', body: 'reps', sets: 3, reps: 8 });
  });
  it('peso do corpo no topo: acrescentar carga', () => {
    const s = suggestProgression({ measure: 'REPS', equipment: 'body only', last: { date: '2026-12-16', sets: [12, 12, 12].map((r) => ({ reps: r, weightGrams: null, durationSec: null })) }, target });
    expect(suggestionText(s, 0, [], null)).toEqual({ title: 'top', body: 'addLoad' });
  });
});

describe('sameSetsComparison: só as mesmas séries', () => {
  it('com 2 feitas, usa as 2 primeiras da última vez (sem descida falsa a meio)', () => {
    const c = sameSetsComparison(at([12, 11]), at([11, 11, 11]))!;
    expect(c.sets).toMatchObject({ value: 2, delta: 0 });
    expect(c.reps).toMatchObject({ value: 23, delta: 1 });
    expect(c.volumeGrams).toMatchObject({ value: 23 * 160_000, delta: 160_000 });
  });
  it('sem última vez ou sem séries: nada', () => {
    expect(sameSetsComparison([], at([11]))).toBeNull();
    expect(sameSetsComparison(at([11]), null)).toBeNull();
  });
});

describe('setDelta: a seta de cada série', () => {
  it('reps a mais ou a menos na mesma carga; igual não tem seta', () => {
    expect(setDelta({ reps: 12, weightGrams: 160000 }, { reps: 11, weightGrams: 160000 })).toEqual({ kind: 'reps', delta: 1 });
    expect(setDelta({ reps: 10, weightGrams: 160000 }, { reps: 11, weightGrams: 160000 })).toEqual({ kind: 'reps', delta: -1 });
    expect(setDelta({ reps: 11, weightGrams: 160000 }, { reps: 11, weightGrams: 160000 })).toBeNull();
  });
  it('carga mudou: a seta é da carga; tempo nos exercícios por tempo', () => {
    expect(setDelta({ reps: 8, weightGrams: 52500 }, { reps: 12, weightGrams: 50000 })).toEqual({ kind: 'kg', delta: 2500 });
    expect(setDelta({ durationSec: 60 }, { durationSec: 45 })).toEqual({ kind: 'sec', delta: 15 });
    expect(setDelta({ reps: 8 }, undefined)).toBeNull();
  });
});

describe('ordem: saltar um exercício e voltar a ele', () => {
  const items = (a: number, b: number, c: number) => [
    { id: 'A', targetSets: 3, done: a },
    { id: 'B', targetSets: 3, done: b },
    { id: 'C', targetSets: 3, done: c },
  ];
  it('começa no primeiro e segue a ordem', () => {
    expect(guidedFocus(items(0, 0, 0), null, null)).toBe('A');
    expect(nextStep(items(3, 0, 0), 'A')).toEqual({ kind: 'exercise', id: 'B' });
    expect(nextStep(items(2, 0, 0), 'A')).toEqual({ kind: 'set' });
  });
  it('máquina ocupada: salta para C; ao acabar C, volta ao B que ficou para trás', () => {
    expect(guidedFocus(items(3, 0, 0), 'A', 'C')).toBe('C');
    expect(guidedFocus(items(3, 0, 1), 'C', null)).toBe('C');
    expect(nextStep(items(3, 0, 3), 'C')).toEqual({ kind: 'exercise', id: 'B' });
    expect(itemState(items(3, 0, 3)[1]!, 'C')).toBe('todo');
  });
  it('B a meio e salta para C: no fim de C volta ao B a meio', () => {
    expect(nextStep(items(3, 1, 3), 'C')).toEqual({ kind: 'exercise', id: 'B' });
    expect(itemState(items(3, 1, 3)[1]!, 'C')).toBe('partial');
  });
  it('escolher em «Ver tudo» e voltar sem guardar: a ordem fica igual', () => {
    expect(guidedFocus(items(1, 0, 0), 'A', null)).toBe('A');
  });
  it('última série do treino: terminar', () => {
    expect(nextStep(items(3, 3, 3), 'C')).toEqual({ kind: 'finish' });
  });
  it('exercício sem nº de séries (treino livre): fica nele', () => {
    expect(nextStep([{ id: 'X', targetSets: null, done: 4 }], 'X')).toEqual({ kind: 'set' });
  });
});
