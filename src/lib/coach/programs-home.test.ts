import { describe, expect, it } from 'vitest';
import { canUseTemplate, foldName, libraryUsage, preparing, programsView, reviewState, sortWithStudents } from './programs-home';

describe('Programas do coach (R62)', () => {
  it('abre a parte do endereço; o resto abre «Dos alunos»', () => {
    expect(programsView('forms')).toBe('forms');
    expect(programsView('library')).toBe('library');
    expect(programsView('x')).toBe('students');
    expect(programsView()).toBe('students');
  });

  it('«Com os alunos»: vencidos e mais próximos primeiro, sem prazo no fim', () => {
    const d = (s: string) => new Date(`${s}T10:00:00Z`);
    const rows = [
      { name: 'Sem prazo antigo', reviewAt: null, sentAt: d('2026-11-01') },
      { name: 'Janeiro', reviewAt: '2027-01-14', sentAt: d('2026-12-01') },
      { name: 'Vencido', reviewAt: '2026-12-20', sentAt: d('2026-11-20') },
      { name: 'Sem prazo recente', reviewAt: null, sentAt: d('2026-12-20') },
      { name: 'Hoje', reviewAt: '2026-12-28', sentAt: d('2026-11-30') },
    ];
    expect(sortWithStudents(rows).map((r) => r.name)).toEqual(['Vencido', 'Hoje', 'Janeiro', 'Sem prazo recente', 'Sem prazo antigo']);
  });

  it('estado do prazo no dia do aluno', () => {
    expect(reviewState(null, '2026-12-28')).toEqual({ key: 'none' });
    expect(reviewState('2026-12-28', '2026-12-28')).toEqual({ key: 'today' });
    expect(reviewState('2026-12-20', '2026-12-28')).toEqual({ key: 'late', date: '2026-12-20' });
    expect(reviewState('2027-01-14', '2026-12-28')).toEqual({ key: 'on', date: '2027-01-14' });
  });

  it('limite de modelos no plano grátis', () => {
    expect(libraryUsage(1, 2)).toEqual({ counted: true, full: false });
    expect(libraryUsage(2, 2)).toEqual({ counted: true, full: true });
    expect(libraryUsage(9, null)).toEqual({ counted: false, full: false });
  });

  it('um modelo sem treinos (ou só com treinos vazios) não se usa', () => {
    expect(canUseTemplate({ workouts: 0, exercises: 0 })).toBe(false);
    expect(canUseTemplate({ workouts: 2, exercises: 0 })).toBe(false);
    expect(canUseTemplate({ workouts: 2, exercises: 9 })).toBe(true);
  });

  it('«A preparar»: pedidos, rascunhos e IA, por esta ordem; quem já tem programa não aparece como pedido', () => {
    const items = preparing({
      wants: [
        { studentId: 'p', linkId: 'lp' },
        { studentId: 'b', linkId: 'lb' },
        { studentId: 'c', linkId: 'lc' },
        { studentId: 'r', linkId: 'lr' },
      ],
      drafts: [{ studentId: 'b', linkId: 'lb', programId: 'x', name: 'Corpo inteiro', workouts: 3 }],
      sentLinks: ['lc'],
      ai: [{ studentId: 'r', linkId: 'lr', queued: false, since: new Date() }],
    });
    expect(items.map((i) => `${i.kind}:${i.studentId}`)).toEqual(['wants:p', 'draft:b', 'ai:r']);
  });

  it('pesquisa sem acentos nem maiúsculas', () => {
    expect(foldName('Inês Santos')).toBe('ines santos');
  });
});

describe('Endereços antigos (R62)', () => {
  it('/coach/forms só redireciona: não entra na pilha do ‹', async () => {
    const { isRedirectOnly } = await import('@/lib/nav-history');
    expect(isRedirectOnly('/coach/forms')).toBe(true);
    expect(isRedirectOnly('/coach/forms/abc')).toBe(false);
  });
});
