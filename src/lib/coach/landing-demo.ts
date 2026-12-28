/**
 * Demonstração do modo coach na página do convite (R66). Puro (testado em landing-demo.test.ts): o estado do telemóvel,
 * o que cada toque muda e o guião da reprodução automática. Não fala com o servidor; os alunos são fictícios.
 */
export type DemoScreen = 'today' | 'session' | 'programs' | 'program' | 'messages' | 'question' | 'students' | 'student';
export type DemoTab = 'students' | 'programs' | 'today' | 'messages';
export type DemoField = 'comment' | 'reply';

export interface DemoState {
  screen: DemoScreen;
  swap: 'open' | 'approved' | 'rejected';
  /** `null`: ninguém escreveu; o campo mostra a sugestão. */
  comment: string | null;
  commentSent: boolean;
  sheet: boolean;
  weeks: number;
  programSent: boolean;
  reply: string | null;
  replySent: boolean;
}

export type DemoAction =
  | { type: 'go'; screen: DemoScreen }
  | { type: 'swap'; approve: boolean }
  | { type: 'write'; field: DemoField; text: string }
  | { type: 'sendComment' }
  | { type: 'sheet'; open: boolean }
  | { type: 'weeks'; weeks: number }
  | { type: 'sendProgram' }
  | { type: 'sendReply' };

/** Prazos de revisão que a folha «Enviar» do app oferece (R54), sem o «Sem prazo». */
export const DEMO_WEEKS = [2, 4, 6, 8, 12] as const;

export const DEMO_START: DemoState = {
  screen: 'today',
  swap: 'open',
  comment: null,
  commentSent: false,
  sheet: false,
  weeks: 4,
  programSent: false,
  reply: null,
  replySent: false,
};

export function demoReducer(s: DemoState, a: DemoAction): DemoState {
  switch (a.type) {
    case 'go':
      return { ...s, screen: a.screen, sheet: false };
    case 'swap':
      return s.swap === 'open' ? { ...s, swap: a.approve ? 'approved' : 'rejected' } : s;
    case 'write':
      return a.field === 'comment' ? { ...s, comment: a.text } : { ...s, reply: a.text };
    case 'sendComment':
      return s.comment === null || s.comment.trim() ? { ...s, commentSent: true } : s;
    case 'sheet':
      return { ...s, sheet: a.open && !s.programSent };
    case 'weeks':
      return { ...s, weeks: a.weeks };
    case 'sendProgram':
      return { ...s, programSent: true, sheet: false };
    case 'sendReply':
      return s.reply === null || s.reply.trim() ? { ...s, replySent: true } : s;
  }
}

/** Quantas coisas faltam em «Por tratar»: a troca, o programa e a dúvida. */
export function demoLeft(s: DemoState): number {
  return Number(s.swap === 'open') + Number(!s.programSent) + Number(!s.replySent);
}

export function demoTab(screen: DemoScreen): DemoTab {
  if (screen === 'programs' || screen === 'program') return 'programs';
  if (screen === 'messages' || screen === 'question') return 'messages';
  if (screen === 'students' || screen === 'student') return 'students';
  return 'today';
}

export const DEMO_STEPS = ['today', 'swap', 'comment', 'program', 'question', 'student'] as const;

/** Passo a destacar quando é a pessoa a mexer no telemóvel. */
export function demoStepFor(s: DemoState): number {
  if (s.screen === 'today') return s.swap === 'open' ? 0 : 1;
  return { session: 2, programs: 3, program: 3, messages: 4, question: 4, students: 5, student: 5 }[s.screen];
}

/** Uma deixa do guião: espera `wait` ms, toca em `tap` (o `data-tap` do elemento) ou escreve num campo. */
export interface DemoCue {
  step: number;
  wait: number;
  tap?: string;
  act?: DemoAction;
  write?: DemoField;
}

export const DEMO_SCRIPT: DemoCue[] = [
  { step: 0, wait: 3200 },
  { step: 1, wait: 700, tap: 'approve', act: { type: 'swap', approve: true } },
  { step: 1, wait: 2200 },
  { step: 2, wait: 300, tap: 'open-session', act: { type: 'go', screen: 'session' } },
  { step: 2, wait: 1500, write: 'comment' },
  { step: 2, wait: 500, tap: 'send-comment', act: { type: 'sendComment' } },
  { step: 2, wait: 1900 },
  { step: 3, wait: 200, tap: 'tab-programs', act: { type: 'go', screen: 'programs' } },
  { step: 3, wait: 1100, tap: 'open-program', act: { type: 'go', screen: 'program' } },
  { step: 3, wait: 1700, tap: 'open-sheet', act: { type: 'sheet', open: true } },
  { step: 3, wait: 900, tap: 'weeks-6', act: { type: 'weeks', weeks: 6 } },
  { step: 3, wait: 700, tap: 'send-program', act: { type: 'sendProgram' } },
  { step: 3, wait: 2000 },
  { step: 4, wait: 200, tap: 'tab-messages', act: { type: 'go', screen: 'messages' } },
  { step: 4, wait: 1100, tap: 'open-question', act: { type: 'go', screen: 'question' } },
  { step: 4, wait: 1500, write: 'reply' },
  { step: 4, wait: 400, tap: 'send-reply', act: { type: 'sendReply' } },
  { step: 4, wait: 2000 },
  { step: 5, wait: 200, tap: 'tab-students', act: { type: 'go', screen: 'students' } },
  { step: 5, wait: 1700, tap: 'open-student', act: { type: 'go', screen: 'student' } },
  { step: 5, wait: 3600 },
  { step: 5, wait: 200, tap: 'tab-today', act: { type: 'go', screen: 'today' } },
];

/** Primeira deixa de um passo e o estado do telemóvel nessa altura (para saltar para lá). */
export function demoAtStep(step: number): { cue: number; state: DemoState } {
  const found = DEMO_SCRIPT.findIndex((c) => c.step === step);
  const cue = found < 0 ? 0 : found;
  const state = DEMO_SCRIPT.slice(0, cue).reduce((s, c) => (c.act ? demoReducer(s, c.act) : s), DEMO_START);
  return { cue, state };
}
