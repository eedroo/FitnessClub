/**
 * R76 — O aluno está a treinar agora (puro): uma sessão por terminar, de um treino deste programa (ou deste treino),
 * começada há menos de 4 horas. Só avisa o coach; não bloqueia nada.
 */
export const LIVE_WINDOW_MS = 4 * 60 * 60 * 1000;

export interface LiveCandidate {
  workoutId: string | null;
  startedAt: Date;
  endedAt: Date | null;
}

export function liveSession<T extends LiveCandidate>(sessions: T[], workoutIds: string[], now: Date): T | null {
  return (
    sessions.find(
      (s) => s.endedAt === null && s.workoutId !== null && workoutIds.includes(s.workoutId) && now.getTime() - s.startedAt.getTime() < LIVE_WINDOW_MS && s.startedAt.getTime() <= now.getTime(),
    ) ?? null
  );
}

/**
 * Ordem dos exercícios de uma sessão em curso: os itens do treino, depois os acrescentados na sessão, depois qualquer
 * outro com séries. Assim, retirar ou trocar um exercício do treino nunca esconde as séries já feitas.
 */
export function sessionExerciseOrder(itemExerciseIds: string[], extraExercises: string[], setExerciseIds: string[]): string[] {
  return [...new Set([...itemExerciseIds, ...extraExercises, ...setExerciseIds])];
}
