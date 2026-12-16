/**
 * Exercícios de tempo: os de cardio contínuo (bicicleta, passadeira, elíptica…) contam-se em minutos; os outros
 * (pranchas, alongamentos, sprints) em segundos. A base guarda sempre segundos (`targetSec`, `durationSec`). Puro.
 */

/** Cardio que continua em segundos (esforços curtos). */
const SHORT_CARDIO = new Set(['Prowler_Sprint']);

/** Alvo por defeito do cardio em minutos: 1 × 20 min. */
export const CARDIO_DEFAULT = { sets: 1, sec: 20 * 60 } as const;

export function usesMinutes(e: { id: string; category: string; measure: string }): boolean {
  return e.measure === 'DURATION' && e.category === 'cardio' && !SHORT_CARDIO.has(e.id);
}

export type DurationText = { key: 'seconds'; n: number } | { key: 'minutes'; n: number } | { key: 'minSec'; m: number; s: number };

/** Como mostrar uma duração: até 59 s em segundos; daí para cima em minutos (com os segundos, se sobrarem). */
export function durationText(sec: number): DurationText {
  if (sec < 60) return { key: 'seconds', n: sec };
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s ? { key: 'minSec', m, s } : { key: 'minutes', n: m };
}

/** Com o tradutor de `fitness.target` (chaves seconds, minutes, minSec). */
export function formatDuration(sec: number, t: (key: string, values: Record<string, number>) => string): string {
  const d = durationText(sec);
  return d.key === 'minSec' ? t('minSec', { m: d.m, s: d.s }) : t(d.key, { n: d.n });
}
