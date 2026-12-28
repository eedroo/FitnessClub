/**
 * R64 — Programa aberto do lado do coach (puro, testado): o estado do programa, as ações do «…» em cada estado (só as
 * possíveis), quando se pode enviar e quando o envio pede um prazo. As regras do prazo são as da R54/R56.
 */
export type CoachProgramState = 'draft' | 'sent' | 'student' | 'library';

export function coachProgramState(p: { library: boolean; coachAuthor: boolean; draft: boolean }): CoachProgramState {
  if (p.library) return 'library';
  if (!p.coachAuthor) return 'student';
  return p.draft ? 'draft' : 'sent';
}

export type CoachProgramAction = 'edit' | 'reorder' | 'deadline' | 'saveLibrary' | 'regenerate' | 'discard' | 'archive';

/**
 * «…» do programa: rascunho — editar, reordenar, guardar nos modelos, pedir outro à IA (só com IA), apagar o rascunho;
 * enviado — editar, reordenar, mudar o prazo, guardar nos modelos; do próprio aluno — editar e reordenar, só no modo
 * de edição; modelo — editar, reordenar, arquivar. Reordenar só com dois treinos ou mais.
 */
export function coachProgramActions(p: { state: CoachProgramState; workouts: number; editing?: boolean; ai?: boolean }): CoachProgramAction[] {
  const reorder: CoachProgramAction[] = p.workouts > 1 ? ['reorder'] : [];
  switch (p.state) {
    case 'draft':
      return ['edit', ...reorder, 'saveLibrary', ...(p.ai ? (['regenerate'] as const) : []), 'discard'];
    case 'sent':
      return ['edit', ...reorder, 'deadline', 'saveLibrary'];
    case 'student':
      return p.editing ? ['edit', ...reorder] : [];
    case 'library':
      return ['edit', ...reorder, 'archive'];
  }
}

/** Só se envia com pelo menos um treino com exercícios (a mesma regra de `sendProgram`). */
export function canSendProgram(workoutsWithItems: number): boolean {
  return workoutsWithItems > 0;
}

/** R54/R56: o primeiro envio pede sempre o prazo; uma atualização só o pede se o prazo anterior já chegou. */
export function sendAsksDeadline(p: { draft: boolean; due: boolean }): boolean {
  return p.draft || p.due;
}
