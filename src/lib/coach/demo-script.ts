/** Uma deixa do guião de uma demonstração (R66): espera `wait` ms, toca em `tap` (o `data-tap` do elemento) ou escreve num campo. */
export interface Cue<A> {
  step: number;
  wait: number;
  tap?: string;
  act?: A;
  write?: string;
}

/** Primeira deixa de um passo e o estado do telemóvel nessa altura (para saltar para lá). */
export function scriptAtStep<S, A>(script: Cue<A>[], reduce: (s: S, a: A) => S, start: S, step: number): { cue: number; state: S } {
  const found = script.findIndex((c) => c.step === step);
  const cue = found < 0 ? 0 : found;
  const state = script.slice(0, cue).reduce((s, c) => (c.act ? reduce(s, c.act) : s), start);
  return { cue, state };
}
