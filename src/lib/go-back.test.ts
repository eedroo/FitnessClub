import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NAV_REPLACE_KEY, NAV_STACK_KEY } from './nav-history';
import { finishFlow, goBack, leaveDeleted, resetNavStack } from './go-back';

const store = new Map<string, string>();
const router = () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn(), refresh: vi.fn() });
const stack = () => JSON.parse(store.get(NAV_STACK_KEY) ?? '[]');

beforeEach(() => {
  store.clear();
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
});

describe('voltar inteligente (R59)', () => {
  it('com histórico no app volta à página anterior; vindo de fora vai à página mãe sem a empilhar', () => {
    store.set(NAV_STACK_KEY, JSON.stringify(['/coach', '/coach/students/s1/anamnesis']));
    const r = router();
    goBack(r, '/coach/students/s1');
    expect(r.back).toHaveBeenCalled();
    store.set(NAV_STACK_KEY, JSON.stringify(['/coach/students/s1/anamnesis']));
    const r2 = router();
    goBack(r2, '/coach/students/s1');
    expect(r2.replace).toHaveBeenCalledWith('/coach/students/s1');
    expect(store.get(NAV_REPLACE_KEY)).toBe('1');
  });

  it('fim de um formulário substitui a página do formulário', () => {
    const r = router();
    finishFlow(r, '/ai/program/r1');
    expect(r.replace).toHaveBeenCalledWith('/ai/program/r1');
    expect(r.push).not.toHaveBeenCalled();
    expect(store.get(NAV_REPLACE_KEY)).toBe('1');
  });

  it('item apagado: volta à página de antes se não for dele', () => {
    store.set(NAV_STACK_KEY, JSON.stringify(['/', '/programs/p1']));
    const r = router();
    leaveDeleted(r, '/programs/p1', '/programs');
    expect(r.back).toHaveBeenCalled();
    expect(stack()).toEqual(['/', '/programs/p1']);
  });

  it('item apagado a partir de uma página dele: vai para a lista e tira as páginas dele do ‹', () => {
    store.set(NAV_STACK_KEY, JSON.stringify(['/', '/programs/p1', '/programs/p1/x']));
    const r = router();
    leaveDeleted(r, '/programs/p1', '/programs');
    expect(r.replace).toHaveBeenCalledWith('/programs');
    // O topo provisório é trocado pela lista quando o NavTracker vê a navegação com `replace`.
    expect(stack()).toEqual(['/', '/programs/p1']);
  });

  it('trocar de modo esquece as páginas do outro modo', () => {
    store.set(NAV_STACK_KEY, JSON.stringify(['/', '/corpo']));
    resetNavStack('/coach/todo');
    expect(stack()).toEqual(['/coach/todo']);
  });
});
