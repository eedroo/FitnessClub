import { describe, expect, it } from 'vitest';
import { coachTasks, type CoachTasksInput } from './tasks';

const none: CoachTasksInput = { active: true, weekPlan: null, photoAsked: false, forms: [], anamnesis: 'done', report: null };
const all: CoachTasksInput = {
  active: true,
  weekPlan: { id: 'w1', weekStart: '2026-12-27', today: '2026-12-23' },
  photoAsked: true,
  forms: [{ id: 'f1', name: 'Mensal', questions: 5 }],
  anamnesis: 'requested',
  report: { id: 'r1', kind: 'WEEKLY' },
};

describe('coachTasks', () => {
  it('sem pedidos, sem linhas (o cartão não aparece)', () => {
    expect(coachTasks(none)).toEqual([]);
  });

  it('cada pedido por fazer aparece, pela ordem certa', () => {
    expect(coachTasks(all).map((t) => t.kind)).toEqual(['weekPlan', 'photo', 'form', 'anamnesis', 'report']);
    expect(coachTasks(all).map((t) => t.href)).toEqual(['/coach-plan', '/weight?new=1', '/forms/f1', '/anamnesis', '/coach-reports/r1']);
  });

  it('cada linha desaparece quando fica feita', () => {
    expect(coachTasks({ ...all, weekPlan: null }).some((t) => t.kind === 'weekPlan')).toBe(false);
    expect(coachTasks({ ...all, photoAsked: false }).some((t) => t.kind === 'photo')).toBe(false);
    expect(coachTasks({ ...all, forms: [] }).some((t) => t.kind === 'form')).toBe(false);
    expect(coachTasks({ ...all, anamnesis: 'done' }).some((t) => t.kind === 'anamnesis')).toBe(false);
    expect(coachTasks({ ...all, report: null }).some((t) => t.kind === 'report')).toBe(false);
  });

  it('sem vínculo ativo, nada (mesmo com dados antigos)', () => {
    expect(coachTasks({ ...all, active: false })).toEqual([]);
  });

  it('anamnese em falta vs. pedido de atualização; relatório mensal', () => {
    const t = coachTasks({ ...none, anamnesis: 'missing', report: { id: 'r2', kind: 'MONTHLY' } });
    expect(t[0]).toMatchObject({ kind: 'anamnesis', update: false });
    expect(t[1]).toMatchObject({ kind: 'report', monthly: true });
  });

  it('dias desta semana vs. da próxima', () => {
    expect(coachTasks(all)[0]).toMatchObject({ thisWeek: false });
    expect(coachTasks({ ...all, weekPlan: { id: 'w', weekStart: '2026-12-20', today: '2026-12-23' } })[0]).toMatchObject({ thisWeek: true });
  });

  it('vários formulários, uma linha cada', () => {
    const t = coachTasks({ ...none, forms: [{ id: 'a', name: 'A', questions: 1 }, { id: 'b', name: 'B', questions: 2 }] });
    expect(t.map((x) => x.id)).toEqual(['a', 'b']);
  });
});
