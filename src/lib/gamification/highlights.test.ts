import { describe, expect, it } from 'vitest';
import { profileHighlights } from './highlights';
import type { BadgeState } from './badges';

const b = (id: string, earnedOn: string | null): BadgeState => ({ id: id as BadgeState['id'], earnedOn: earnedOn as BadgeState['earnedOn'], progress: earnedOn ? 1 : 0.3 });

describe('profileHighlights (R48)', () => {
  it('o mais difícil de cada tipo, até três', () => {
    const h = profileHighlights([b('first_workout', '2026-01-01'), b('workouts_10', '2026-02-01'), b('workouts_50', '2026-06-01'), b('workouts_100', null)]);
    expect(h).toEqual([{ kind: 'badge', id: 'workouts_50', earnedOn: '2026-06-01' }]);
  });
  it('nunca emblemas por ganhar; com força mostrada, a melhor medalha fica no fim', () => {
    const h = profileHighlights([b('workouts_10', '2026-02-01'), b('workouts_50', null)], [
      { exerciseId: 'squat', tier: 'silver' },
      { exerciseId: 'bench', tier: 'platinum' },
    ] as never);
    expect(h.at(-1)).toEqual({ kind: 'tier', exerciseId: 'bench', tier: 'platinum' });
    expect(h.some((x) => x.kind === 'badge' && x.id === 'workouts_50')).toBe(false);
  });
});
