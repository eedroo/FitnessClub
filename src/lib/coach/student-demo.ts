import type { Cue } from './demo-script';

/**
 * Demonstração do lado do aluno, no convite do coach (R67). Puro (testado em student-demo.test.ts): o estado do
 * telemóvel, o que cada toque muda e o guião. Não fala com o servidor.
 */
export type StudentTab = 'feed' | 'workouts' | 'today' | 'sessions' | 'me';
export type StudentScreen = StudentTab | 'session' | 'done' | 'question';

export interface StudentDemoState {
  screen: StudentScreen;
  /** Séries feitas do supino (0 a `STUDENT_SETS`). */
  sets: number;
  finished: boolean;
  /** `null`: ninguém escreveu; o campo mostra a sugestão. */
  question: string | null;
  asked: boolean;
}

export type StudentDemoAction = { type: 'go'; screen: StudentScreen } | { type: 'set' } | { type: 'finish' } | { type: 'write'; text: string } | { type: 'ask' };

export const STUDENT_SETS = 3;
export const STUDENT_START: StudentDemoState = { screen: 'today', sets: 0, finished: false, question: null, asked: false };

export function studentReducer(s: StudentDemoState, a: StudentDemoAction): StudentDemoState {
  switch (a.type) {
    case 'go':
      return { ...s, screen: a.screen };
    case 'set':
      return { ...s, sets: Math.min(STUDENT_SETS, s.sets + 1) };
    case 'finish':
      return s.sets === STUDENT_SETS ? { ...s, finished: true, screen: 'done' } : s;
    case 'write':
      return { ...s, question: a.text };
    case 'ask':
      return s.question === null || s.question.trim() ? { ...s, asked: true } : s;
  }
}

export function studentTab(screen: StudentScreen): StudentTab {
  return screen === 'session' || screen === 'done' || screen === 'question' ? 'today' : screen;
}

export const STUDENT_STEPS = ['today', 'session', 'comment', 'question', 'progress'] as const;

export function studentStepFor(s: StudentDemoState): number {
  return { today: 0, workouts: 0, feed: 0, session: 1, done: 2, question: 3, sessions: 4, me: 4 }[s.screen];
}

export const STUDENT_SCRIPT: Cue<StudentDemoAction>[] = [
  { step: 0, wait: 3200 },
  { step: 1, wait: 300, tap: 'start', act: { type: 'go', screen: 'session' } },
  { step: 1, wait: 1600, tap: 'set', act: { type: 'set' } },
  { step: 1, wait: 700, tap: 'set', act: { type: 'set' } },
  { step: 1, wait: 700, tap: 'set', act: { type: 'set' } },
  { step: 1, wait: 900 },
  { step: 2, wait: 200, tap: 'finish', act: { type: 'finish' } },
  { step: 2, wait: 4800 },
  { step: 3, wait: 200, tap: 'open-question', act: { type: 'go', screen: 'question' } },
  { step: 3, wait: 1100, write: 'question' },
  { step: 3, wait: 400, tap: 'send-question', act: { type: 'ask' } },
  { step: 3, wait: 4200 },
  { step: 4, wait: 200, tap: 'tab-me', act: { type: 'go', screen: 'me' } },
  { step: 4, wait: 3600 },
];
