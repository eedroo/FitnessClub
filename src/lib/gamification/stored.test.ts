import { describe, expect, it } from 'vitest';
import { GAME_MAX_AGE_MS, gameFresh } from './stored';

describe('gameFresh', () => {
  const now = new Date('2026-12-14T12:00:00Z');
  const row = { dirty: false, weekStart: new Date('2026-12-13T00:00:00Z'), computedAt: new Date(now.getTime() - 60_000) };
  it('vale enquanto limpo, na mesma semana e com menos de 24 h', () => {
    expect(gameFresh(row, '2026-12-13', now)).toBe(true);
  });
  it('recalcula se mudou algo, se a semana virou ou se ficou velho', () => {
    expect(gameFresh({ ...row, dirty: true }, '2026-12-13', now)).toBe(false);
    expect(gameFresh(row, '2026-12-20', now)).toBe(false);
    expect(gameFresh({ ...row, computedAt: new Date(now.getTime() - GAME_MAX_AGE_MS) }, '2026-12-13', now)).toBe(false);
  });
});
