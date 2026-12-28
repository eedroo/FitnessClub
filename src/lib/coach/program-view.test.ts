import { describe, expect, it } from 'vitest';
import { canSendProgram, coachProgramActions, coachProgramState, sendAsksDeadline } from './program-view';

describe('Programa do coach (R63)', () => {
  it('estado', () => {
    expect(coachProgramState({ library: true, coachAuthor: true, draft: false })).toBe('library');
    expect(coachProgramState({ library: false, coachAuthor: false, draft: false })).toBe('student');
    expect(coachProgramState({ library: false, coachAuthor: true, draft: true })).toBe('draft');
    expect(coachProgramState({ library: false, coachAuthor: true, draft: false })).toBe('sent');
  });

  it('menu: só as ações possíveis em cada estado', () => {
    expect(coachProgramActions({ state: 'draft', workouts: 3, ai: true })).toEqual(['edit', 'reorder', 'saveLibrary', 'regenerate', 'discard']);
    expect(coachProgramActions({ state: 'draft', workouts: 1, ai: false })).toEqual(['edit', 'saveLibrary', 'discard']);
    expect(coachProgramActions({ state: 'sent', workouts: 2 })).toEqual(['edit', 'reorder', 'deadline', 'saveLibrary']);
    expect(coachProgramActions({ state: 'student', workouts: 3, editing: false })).toEqual([]);
    expect(coachProgramActions({ state: 'student', workouts: 3, editing: true })).toEqual(['edit', 'reorder']);
    expect(coachProgramActions({ state: 'library', workouts: 0 })).toEqual(['edit', 'archive']);
  });

  it('um rascunho sem treinos com exercícios não se envia', () => {
    expect(canSendProgram(0)).toBe(false);
    expect(canSendProgram(2)).toBe(true);
  });

  it('envio: o rascunho pede o prazo; a atualização só com o prazo vencido', () => {
    expect(sendAsksDeadline({ draft: true, due: false })).toBe(true);
    expect(sendAsksDeadline({ draft: false, due: true })).toBe(true);
    expect(sendAsksDeadline({ draft: false, due: false })).toBe(false);
  });
});
