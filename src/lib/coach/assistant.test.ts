import { describe, expect, it } from 'vitest';
import { checkStudentWeek, checkWeekly, fakeStudentWeek, fakeWeekly, studentFacts, studentWeekPrompt, type StudentFacts } from './assistant';
import { aiVisibleToStudent } from './permissions';
import { studentStats } from './stats';

const stats = studentStats({ days: ['2026-12-01', '2026-12-03'], today: '2026-12-06', since: '2026-10-01', plannedDays: [1, 3, 5], alertDays: 4, dropPct: 50 });
const facts: StudentFacts[] = [studentFacts('A1', stats, { prs: 1, plannedDays: 3, openQuestions: 0 }), studentFacts('A2', stats, { prs: 0, plannedDays: 2, openQuestions: 1 })];

describe('IA assistente do coach', () => {
  it('os factos só levam aliases e números (nada de nomes)', () => {
    expect(Object.keys(facts[0]!)).not.toContain('name');
    expect(facts[0]!.student).toBe('A1');
    expect(facts[0]!.sessions).toBe(2);
  });
  it('exige uma retrospetiva por aluno, aliases conhecidos e nada de aliases nas mensagens', () => {
    const ok = fakeWeekly(facts, 'pt-PT');
    expect(checkWeekly(ok, ['A1', 'A2']).ok).toBe(true);
    expect(checkWeekly({ ...ok, retros: ok.retros.slice(0, 1) }, ['A1', 'A2']).ok).toBe(false);
    expect(checkWeekly({ ...ok, highlights: [{ student: 'A9', note: 'quem?' }] }, ['A1', 'A2']).ok).toBe(false);
    expect(checkWeekly({ ...ok, retros: ok.retros.map((r) => ({ ...r, message: 'Parabéns, A2, ótima semana!' })) }, ['A1', 'A2']).ok).toBe(false);
  });
  it('nada da IA chega ao aluno sem aprovação do coach', () => {
    expect(aiVisibleToStudent({ approvedAt: null })).toBe(false);
    expect(aiVisibleToStudent({ approvedAt: new Date(), discardedAt: new Date() })).toBe(false);
    expect(aiVisibleToStudent({ approvedAt: new Date() })).toBe(true);
  });
});

describe('relatório semanal de um aluno', () => {
  const facts = { weekStart: '2026-12-13', sessions: 3, prevWeekSessions: 2, avgPerWeekLast4: 2.5, sets: 54, prs: 1, topExercises: ['Supino'], questions: 0, plannedDaysPerWeek: 3 };
  it('o prompt leva os factos e a língua', () => {
    const p = studentWeekPrompt(facts, 'pt-BR');
    expect(p).toContain('Brazilian Portuguese');
    expect(p).toContain('"sessions": 3');
  });
  it('a resposta falsa passa na validação', () => {
    expect(checkStudentWeek(fakeStudentWeek(facts, 'pt-BR')).ok).toBe(true);
    expect(checkStudentWeek({ report: 'curto', focus: [] }).ok).toBe(false);
  });
});
