import { describe, expect, it } from 'vitest';
import { statusAfterReply, ticketBlock, ticketMediaProblem } from './ticket-rules';

const cfg = { imageMaxBytes: 8_000_000, videoMaxBytes: 40_000_000, videoMaxSec: 30 };
const types = ['image/jpeg', 'video/mp4', 'video/quicktime'];

describe('chamados por exercício', () => {
  it('só com coach ativo, com texto e dentro do limite diário', () => {
    const ok = { hasActiveCoach: true, createdToday: 0, perDay: 10, hasText: true };
    expect(ticketBlock(ok)).toBeNull();
    expect(ticketBlock({ ...ok, hasActiveCoach: false })).toBe('no_coach');
    expect(ticketBlock({ ...ok, hasText: false })).toBe('empty');
    expect(ticketBlock({ ...ok, createdToday: 10 })).toBe('limit');
  });
  it('vídeo até 30 s e dentro do tamanho máximo', () => {
    expect(ticketMediaProblem({ contentType: 'video/mp4', size: 10_000_000, durationSec: 28 }, cfg, types)).toBeNull();
    expect(ticketMediaProblem({ contentType: 'video/mp4', size: 10_000_000, durationSec: 45 }, cfg, types)).toBe('too_long');
    expect(ticketMediaProblem({ contentType: 'video/mp4', size: 10_000_000 }, cfg, types)).toBe('too_long');
    expect(ticketMediaProblem({ contentType: 'video/mp4', size: 50_000_000, durationSec: 10 }, cfg, types)).toBe('too_big');
    expect(ticketMediaProblem({ contentType: 'image/jpeg', size: 9_000_000 }, cfg, types)).toBe('too_big');
    expect(ticketMediaProblem({ contentType: 'application/pdf', size: 1 }, cfg, types)).toBe('type');
  });
  it('resposta do coach → respondido; do aluno → aberto', () => {
    expect(statusAfterReply(true)).toBe('ANSWERED');
    expect(statusAfterReply(false)).toBe('OPEN');
  });
});
