import type { TicketStatus } from '@prisma/client';

/** Regras dos chamados por exercício (puras, testadas). */
export type TicketBlock = 'no_coach' | 'limit' | 'empty';

/** Só com coach ativo; texto obrigatório; limite diário da config. */
export function ticketBlock(f: { hasActiveCoach: boolean; createdToday: number; perDay: number; hasText: boolean }): TicketBlock | null {
  if (!f.hasActiveCoach) return 'no_coach';
  if (!f.hasText) return 'empty';
  if (f.createdToday >= f.perDay) return 'limit';
  return null;
}

export type MediaProblem = 'type' | 'too_big' | 'too_long';

/** Foto ou vídeo: tipo aceite, tamanho máximo da config e vídeo até `videoMaxSec` (a duração vem do browser). */
export function ticketMediaProblem(
  m: { contentType: string; size: number; durationSec?: number | null },
  cfg: { imageMaxBytes: number; videoMaxBytes: number; videoMaxSec: number },
  allowed: string[],
): MediaProblem | null {
  if (!allowed.includes(m.contentType)) return 'type';
  const video = m.contentType.startsWith('video/');
  if (m.size > (video ? cfg.videoMaxBytes : cfg.imageMaxBytes)) return 'too_big';
  if (video && (m.durationSec == null || m.durationSec > cfg.videoMaxSec + 0.5)) return 'too_long';
  return null;
}

/** Estado depois de uma resposta: a do coach deixa «respondido»; a do aluno volta a abrir. */
export function statusAfterReply(byCoach: boolean): TicketStatus {
  return byCoach ? 'ANSWERED' : 'OPEN';
}
