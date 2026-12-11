/**
 * «Lembrar de treinar» (puro, testado): o coach só pode lembrar um aluno com vínculo ativo, que não silenciou os
 * lembretes, que ainda não treinou hoje (dia local do aluno) e que ainda não recebeu lembrete hoje.
 * O limite diário vem da config, mas nunca passa de 1 (a base de dados também o garante: único por aluno e dia).
 */
export type ReminderBlock = 'no_link' | 'muted' | 'trained' | 'already_sent';

export interface ReminderFacts {
  linkActive: boolean;
  muted: boolean;
  trainedToday: boolean;
  sentToday: number;
  perDay: number;
}

export function reminderBlock(f: ReminderFacts): ReminderBlock | null {
  if (!f.linkActive) return 'no_link';
  if (f.muted) return 'muted';
  if (f.trainedToday) return 'trained';
  if (f.sentToday >= Math.min(1, Math.max(0, f.perDay))) return 'already_sent';
  return null;
}
