import { describe, expect, it } from 'vitest';
import { directStep, newProgramCopy, newProgramOptions } from './new-program';

describe('R74 opções da folha por tipo de conta', () => {
  it('sem modelos nem IA: só do zero, aberto logo', () => {
    const o = newProgramOptions({ templates: 0, aiOffered: false });
    expect(o).toEqual(['scratch']);
    expect(directStep(o)).toBe('scratch');
    expect(newProgramCopy(o)).toBe('scratch');
  });

  it('com modelos (admin): do zero e modelo, com escolha', () => {
    const o = newProgramOptions({ templates: 3, aiOffered: false });
    expect(o).toEqual(['scratch', 'template']);
    expect(directStep(o)).toBeNull();
    expect(newProgramCopy(o)).toBe('scratchTemplate');
  });

  it('IA ligada pelo admin: a linha aparece; com tudo, a frase fala de tudo', () => {
    expect(newProgramOptions({ templates: 0, aiOffered: true })).toEqual(['scratch', 'ai']);
    expect(newProgramCopy(newProgramOptions({ templates: 0, aiOffered: true }))).toBe('scratchAi');
    expect(newProgramCopy(newProgramOptions({ templates: 2, aiOffered: true }))).toBe('all');
  });
});
