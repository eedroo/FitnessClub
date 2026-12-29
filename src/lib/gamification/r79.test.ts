import { describe, expect, it } from 'vitest';
import { badgeNumbers, badgeSections, type BadgeState } from './badges';

const b = (id: BadgeState['id'], earnedOn: string | null, progress: number, value?: number, target?: number): BadgeState => ({ id, earnedOn, progress, ...(value != null ? { value, target } : {}) });

describe('emblemas: valores e ordem', () => {
  it('valor e limiar: os novos trazem-nos; os guardados antes saem do progresso', () => {
    expect(badgeNumbers(b('sets_1000', null, 0.758, 758, 1000))).toEqual({ value: 758, target: 1000 });
    expect(badgeNumbers(b('sets_1000', null, 0.758))).toEqual({ value: 758, target: 1000 });
    expect(badgeNumbers(b('streak_12', null, 0.75))).toEqual({ value: 9, target: 12 });
  });

  it('ganhos do mais recente ao mais antigo; no mesmo dia, o maior primeiro', () => {
    const { earned } = badgeSections([b('first_workout', '2026-08-20', 1), b('workouts_50', '2026-12-07', 1), b('first_pr', '2026-08-24', 1), b('workouts_10', '2026-08-24', 1)]);
    expect(earned.map((x) => x.id)).toEqual(['workouts_50', 'first_pr', 'workouts_10', 'first_workout']);
  });

  it('a seguir: do mais perto ao mais longe; empate, o limiar menor', () => {
    const { next, earned } = badgeSections([
      b('workouts_250', null, 61 / 250),
      b('sets_1000', null, 0.758),
      b('streak_12', null, 0.75),
      b('workouts_100', null, 0.61),
      b('prs_100', null, 0.46),
      b('streak_26', null, 9 / 26),
      b('first_workout', '2026-08-20', 1),
    ]);
    expect(earned).toHaveLength(1);
    expect(next.map((x) => x.id)).toEqual(['sets_1000', 'streak_12', 'workouts_100', 'prs_100', 'streak_26', 'workouts_250']);
  });

  it('conta nova: nada ganho, todos a seguir, a começar pelos de limiar 1', () => {
    const all = (['first_workout', 'workouts_10', 'first_pr', 'sets_1000', 'streak_4'] as const).map((id) => b(id, null, 0));
    const { earned, next } = badgeSections(all);
    expect(earned).toEqual([]);
    expect(next.map((x) => x.id).slice(0, 2)).toEqual(['first_workout', 'first_pr']);
  });
});
