import type { Cue } from '@/lib/coach/demo-script';
import { sessionXp } from '@/lib/gamification/xp';
import { CLIMB_SETS, climbMe } from './league-climb';

/**
 * Demonstração da home (R80): um treino, do início ao que ele move no clube. Puro (testado em club-demo.test.ts): o
 * estado do telemóvel, o que cada toque muda e o guião. Não fala com o servidor.
 */
export type ClubTab = 'feed' | 'workouts' | 'today' | 'sessions' | 'me';
export type ClubScreen = ClubTab | 'session' | 'done' | 'ranking' | 'meet';

export interface ClubDemoState {
  screen: ClubScreen;
  /** Séries feitas do supino (0 a `CLUB_SETS`). */
  sets: number;
  finished: boolean;
  shared: boolean;
  going: boolean;
}
export type ClubDemoAction = { type: 'go'; screen: ClubScreen } | { type: 'set' } | { type: 'finish' } | { type: 'share' } | { type: 'join' };

export const CLUB_SETS = 3;
/** O treino do exemplo: 18 séries e um recorde. */
export const CLUB_XP = sessionXp({ sets: CLIMB_SETS, prs: 1 });
/** O degrau de `league-climb.ts` em que a pessoa está antes e depois do treino. */
export const clubClimbStep = (finished: boolean) => (finished ? 2 : 0);
export const clubXp = (finished: boolean) => climbMe(clubClimbStep(finished)).xp;
export const CLUB_START: ClubDemoState = { screen: 'today', sets: 0, finished: false, shared: false, going: false };

export function clubReducer(s: ClubDemoState, a: ClubDemoAction): ClubDemoState {
  switch (a.type) {
    case 'go':
      return { ...s, screen: a.screen };
    case 'set':
      return { ...s, sets: Math.min(CLUB_SETS, s.sets + 1) };
    case 'finish':
      return s.sets === CLUB_SETS ? { ...s, finished: true, screen: 'done' } : s;
    case 'share':
      return s.finished ? { ...s, shared: true, screen: 'feed' } : s;
    case 'join':
      return { ...s, going: true };
  }
}

export function clubTab(screen: ClubScreen): ClubTab {
  if (screen === 'session' || screen === 'done') return 'today';
  return screen === 'ranking' || screen === 'meet' ? 'feed' : screen;
}

export const CLUB_STEPS = ['train', 'reward', 'share', 'league', 'meet'] as const;

export function clubStepFor(s: ClubDemoState): number {
  return { today: 0, workouts: 0, session: 0, done: 1, sessions: 1, me: 1, feed: 2, ranking: 3, meet: 4 }[s.screen];
}

export const CLUB_SCRIPT: Cue<ClubDemoAction>[] = [
  { step: 0, wait: 2200 },
  { step: 0, wait: 200, tap: 'start', act: { type: 'go', screen: 'session' } },
  { step: 0, wait: 1300, tap: 'set', act: { type: 'set' } },
  { step: 0, wait: 600, tap: 'set', act: { type: 'set' } },
  { step: 0, wait: 600, tap: 'set', act: { type: 'set' } },
  { step: 1, wait: 700, tap: 'finish', act: { type: 'finish' } },
  { step: 1, wait: 3600 },
  { step: 2, wait: 200, tap: 'share', act: { type: 'share' } },
  { step: 2, wait: 4200 },
  { step: 3, wait: 200, tap: 'ranking', act: { type: 'go', screen: 'ranking' } },
  { step: 3, wait: 3800 },
  { step: 4, wait: 200, tap: 'back', act: { type: 'go', screen: 'feed' } },
  { step: 4, wait: 900, tap: 'meet', act: { type: 'go', screen: 'meet' } },
  { step: 4, wait: 1600, tap: 'join', act: { type: 'join' } },
  { step: 4, wait: 3000 },
];
