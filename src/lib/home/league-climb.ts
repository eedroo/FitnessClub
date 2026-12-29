import { XP, cheerXp, sessionXp } from '@/lib/gamification/xp';
import { rankLeague } from '@/lib/social/leagues';

/**
 * Exemplo de uma semana na Liga Ouro, na home (R80). Puro. Os nomes são inventados; o XP de cada momento sai das regras
 * verdadeiras (`xp.ts`) e a posição de `rankLeague`, por isso a página nunca promete outra coisa.
 */
export const CLIMB_SETS = 18;
export const CLIMB_CHEERS = 5;
export const CLIMB = [
  { id: 'start', xp: 0 },
  { id: 'workout', xp: sessionXp({ sets: CLIMB_SETS, prs: 0 }) },
  { id: 'record', xp: XP.pr },
  { id: 'week', xp: XP.week },
  { id: 'cheers', xp: cheerXp(CLIMB_CHEERS) },
] as const;

/** XP com que «tu» começas e o dos outros quatro. */
const ME = 190;
const OTHERS = [
  { userId: 'cm', name: 'Carolina Matos', xp: 412 },
  { userId: 'tn', name: 'Tiago Neves', xp: 365 },
  { userId: 'is', name: 'Inês Santos', xp: 284 },
  { userId: 'rd', name: 'Rui Duarte', xp: 248 },
];
/** Quantas pessoas tem a liga do exemplo. */
export const CLIMB_TOTAL = 14;

/** A classificação depois dos primeiros `step` momentos (0 = antes de todos), por ordem. */
export function climbBoard(step: number) {
  const mine = CLIMB.slice(0, step + 1).reduce((n, c) => n + c.xp, ME);
  return rankLeague([...OTHERS, { userId: 'me', name: '', xp: mine }]);
}

export const climbMe = (step: number) => climbBoard(step).find((r) => r.userId === 'me')!;
