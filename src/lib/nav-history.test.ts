import { describe, expect, it } from 'vitest';
import { canGoBack, isRedirectOnly, purgePrefix, pushPath, readStack, replacePath, underPrefix } from './nav-history';

describe('histórico de navegação', () => {
  it('empilha, ignora a repetição e reconhece o voltar', () => {
    let s: string[] = [];
    s = pushPath(s, '/sessions/s1');
    s = pushPath(s, '/exercises/Squat');
    expect(s).toEqual(['/sessions/s1', '/exercises/Squat']);
    expect(canGoBack(s)).toBe(true);
    expect(pushPath(s, '/exercises/Squat')).toEqual(s);
    expect(pushPath(s, '/sessions/s1')).toEqual(['/sessions/s1']);
  });

  it('entrada directa (link de fora): sem página anterior', () => {
    expect(canGoBack(pushPath([], '/exercises/Squat'))).toBe(false);
  });

  it('lê com segurança', () => {
    expect(readStack('nope')).toEqual([]);
    expect(readStack('["/a", 3]')).toEqual(['/a']);
  });

  it('R59: substituir troca o topo (fim de formulário) e reconhece o voltar', () => {
    expect(replacePath(['/programs', '/ai/new'], '/ai/program/r1')).toEqual(['/programs', '/ai/program/r1']);
    expect(replacePath(['/programs', '/programs/p1/edit'], '/programs')).toEqual(['/programs']);
    expect(replacePath([], '/groups/g1')).toEqual(['/groups/g1']);
  });

  it('R59: tira as páginas de um item apagado, sem apanhar vizinhos', () => {
    expect(underPrefix('/programs/a/edit', '/programs/a')).toBe(true);
    expect(underPrefix('/programs/ab', '/programs/a')).toBe(false);
    expect(purgePrefix(['/', '/programs/a', '/programs/ab', '/programs/a/w'], '/programs/a')).toEqual(['/', '/programs/ab']);
  });

  it('R59: endereços que só redirecionam não entram na pilha', () => {
    expect(isRedirectOnly('/coach/notices/n1')).toBe(true);
    expect(isRedirectOnly('/coach/notices')).toBe(false);
  });
});
