/**
 * R55 — Conversa do treino (puro, testado). Não há modelo novo: a conversa é a junção, por ordem de hora, dos
 * comentários do coach na sessão (`CoachComment`) e das respostas do aluno a esses comentários (`CoachMessage` com
 * `commentId`), que continuam também no chat.
 */

import { lastTimeLine } from '@/lib/fitness/session-panel';

export type ThreadRole = 'student' | 'coach';

export interface ThreadComment {
  id: string;
  text: string;
  at: Date;
  exerciseId: string | null;
}
export interface ThreadReply {
  id: string;
  text: string | null;
  at: Date;
  commentId: string;
}
export type ThreadItem = { kind: 'comment'; id: string; text: string; at: Date; exerciseId: string | null } | { kind: 'reply'; id: string; text: string; at: Date };

/** Comentários e respostas por ordem de hora (no mesmo instante, o comentário primeiro). Respostas sem texto saem. */
export function mergeThread(comments: ThreadComment[], replies: ThreadReply[]): ThreadItem[] {
  const ids = new Set(comments.map((c) => c.id));
  const items: ThreadItem[] = [
    ...comments.map((c) => ({ kind: 'comment' as const, id: c.id, text: c.text, at: c.at, exerciseId: c.exerciseId })),
    ...replies.filter((r) => ids.has(r.commentId) && r.text?.trim()).map((r) => ({ kind: 'reply' as const, id: r.id, text: r.text!, at: r.at })),
  ];
  return items.sort((a, b) => a.at.getTime() - b.at.getTime() || (a.kind === b.kind ? 0 : a.kind === 'comment' ? -1 : 1));
}

export interface LinkInfo {
  id: string;
  coachId: string;
  studentId: string;
  active: boolean;
}

/**
 * Quem entra e quem escreve. Só o dono do treino e o coach de um vínculo com esse aluno. O aluno só vê a conversa
 * se houver comentários; o coach vê-a vazia, pronta a escrever. Com o vínculo terminado, fica só de leitura.
 * `link`: para o coach, o vínculo dele com o aluno; para o aluno, o do último comentário.
 */
export function threadAccess(p: { viewerId: string; ownerId: string; link: LinkInfo | null; comments: number }): { role: ThreadRole; canWrite: boolean } | null {
  if (p.viewerId === p.ownerId) {
    if (!p.comments || !p.link || p.link.studentId !== p.ownerId) return null;
    return { role: 'student', canWrite: p.link.active };
  }
  if (!p.link || p.link.coachId !== p.viewerId || p.link.studentId !== p.ownerId) return null;
  if (!p.link.active && !p.comments) return null; // vínculo terminado e nada para ler
  return { role: 'coach', canWrite: p.link.active };
}

/** O exercício ligado ao comentário tem de estar nesta sessão (com séries); vazio é sempre válido. */
export function validThreadExercise(exerciseId: string | null | undefined, sessionExerciseIds: string[]): boolean {
  return exerciseId == null || exerciseId === '' || sessionExerciseIds.includes(exerciseId);
}

/** Linha curta das séries de um exercício na conversa: «8 · 8 · 8 × 100 kg», «8 × 100 · 6 × 95» ou «45 s · 40 s». */
export function threadSetsLine(sets: { reps: number | null; weightGrams: number | null; durationSec: number | null }[], kg: (grams: number) => string): string {
  if (sets.some((s) => s.durationSec != null)) return sets.map((s) => `${s.durationSec ?? 0} s`).join(' · ');
  const line = lastTimeLine(sets);
  if (line.kind === 'same') return `${line.sets.map((s) => s.reps ?? 0).join(' · ')} × ${kg(line.weightGrams)} kg`;
  if (line.kind === 'perSet') return line.sets.map((s) => (s.weightGrams != null ? `${s.reps ?? 0} × ${kg(s.weightGrams)}` : String(s.reps ?? 0))).join(' · ');
  return line.sets.map((s) => s.reps ?? 0).join(' · ');
}
