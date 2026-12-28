/**
 * Guia do modo coach (R67): a primeira vez que o coach abre cada separador, uma volta curta pelo ecrã. Puro (testado em
 * tour.test.ts). Os ecrãs vistos ficam em `FitnessPrefs.coachToursSeen`.
 */
export const COACH_TOURS = ['today', 'students', 'programs', 'inbox', 'me'] as const;
export type CoachTour = (typeof COACH_TOURS)[number];

/** O que acender (`data-tour`), por ordem. Sem alvo: cartão ao centro. Os textos são `tour.coach.<ecrã>.<key>`. */
export const COACH_TOUR_STEPS: Record<CoachTour, { key: string; target: string | null }[]> = {
  today: [
    { key: 'hello', target: null },
    { key: 'status', target: 'coach-status' },
    { key: 'todo', target: 'coach-todo' },
    { key: 'notices', target: 'coach-notices' },
    { key: 'nav', target: 'nav' },
  ],
  students: [
    { key: 'list', target: null },
    { key: 'invite', target: 'coach-invite' },
    { key: 'menu', target: 'coach-students-menu' },
  ],
  programs: [
    { key: 'tabs', target: 'coach-programs-tabs' },
    { key: 'library', target: 'coach-programs-library' },
  ],
  inbox: [
    { key: 'conversations', target: 'coach-inbox-conversations' },
    { key: 'questions', target: 'coach-inbox-questions' },
  ],
  me: [
    { key: 'profile', target: null },
    { key: 'settings', target: 'settings' },
  ],
};

const PATHS: Record<string, CoachTour> = { '/coach': 'today', '/coach/students': 'students', '/coach/programs': 'programs', '/coach/inbox': 'inbox', '/corpo': 'me' };

/** O guia por ver neste endereço. Os outros separadores só depois do guia do Hoje, que é o que os apresenta. */
export function coachTourFor(pathname: string, seen: readonly string[]): CoachTour | null {
  const screen = PATHS[pathname];
  if (!screen || seen.includes(screen)) return null;
  return screen === 'today' || seen.includes('today') ? screen : null;
}
