import { describe, expect, it } from 'vitest';
import { goalProgress, groupAccess, ranking, stepGoal, topWithMe } from './groups';

const me = { userId: 'me', sessions: 2, minutes: 95, xp: 260 };

describe('R71 progresso do grupo', () => {
  it('nos três tipos de meta', () => {
    expect(goalProgress(me, 'SESSIONS', 3)).toEqual({ value: 2, progress: 2 / 3, met: false });
    expect(goalProgress(me, 'MINUTES', 90)).toEqual({ value: 95, progress: 1, met: true });
    expect(goalProgress(me, 'XP', 300)).toMatchObject({ value: 260, met: false });
    expect(goalProgress(undefined, 'XP', 300)).toEqual({ value: 0, progress: 0, met: false });
  });

  it('passo dos botões dentro dos limites', () => {
    expect(stepGoal('SESSIONS', 3, 1)).toBe(4);
    expect(stepGoal('SESSIONS', 1, -1)).toBe(1);
    expect(stepGoal('SESSIONS', 14, 1)).toBe(14);
    expect(stepGoal('MINUTES', 150, 1)).toBe(160);
    expect(stepGoal('MINUTES', 10, -1)).toBe(10);
    expect(stepGoal('MINUTES', 155, -1)).toBe(150);
    expect(stepGoal('XP', 300, -1)).toBe(250);
    expect(stepGoal('XP', 5000, 1)).toBe(5000);
    expect(stepGoal('XP', 320, 1)).toBe(350);
  });

  it('cinco primeiros e a minha linha se estiver abaixo', () => {
    const stats = ['a', 'b', 'c', 'd', 'e', 'f', 'me'].map((userId, i) => ({ userId, sessions: 10 - i, minutes: 0, xp: 0 }));
    const ranked = ranking(stats, 'SESSIONS', 3);
    const v = topWithMe(ranked, 'me');
    expect(v.top.map((r) => r.userId)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(v.me?.place).toBe(7);
    expect(v.hidden).toBe(2);
    expect(topWithMe(ranked, 'b').me).toBeNull();
  });

  it('grupo visto por quem não é membro', () => {
    expect(groupAccess(true, false)).toBe('member');
    expect(groupAccess(false, true)).toBe('visitor');
    expect(groupAccess(false, false)).toBe('none');
  });
});
