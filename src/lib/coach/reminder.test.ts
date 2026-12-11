import { describe, expect, it } from 'vitest';
import { reminderBlock, type ReminderFacts } from './reminder';

const base: ReminderFacts = { linkActive: true, muted: false, trainedToday: false, sentToday: 0, perDay: 1 };

describe('«Lembrar de treinar»', () => {
  it('pode lembrar quem ainda não treinou e não recebeu lembrete hoje', () => {
    expect(reminderBlock(base)).toBeNull();
  });
  it('no máximo um por aluno por dia', () => {
    expect(reminderBlock({ ...base, sentToday: 1 })).toBe('already_sent');
    // mesmo que a config diga mais, nunca passa de 1
    expect(reminderBlock({ ...base, sentToday: 1, perDay: 5 })).toBe('already_sent');
    expect(reminderBlock({ ...base, perDay: 0 })).toBe('already_sent');
  });
  it('só se o aluno ainda não treinou hoje', () => {
    expect(reminderBlock({ ...base, trainedToday: true })).toBe('trained');
  });
  it('o aluno pode silenciar; sem vínculo ativo não há lembrete', () => {
    expect(reminderBlock({ ...base, muted: true })).toBe('muted');
    expect(reminderBlock({ ...base, linkActive: false })).toBe('no_link');
  });
});
