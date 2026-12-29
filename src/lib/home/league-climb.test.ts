import { describe, expect, it } from 'vitest';
import { CLIMB, climbBoard, climbMe } from './league-climb';

describe('subida na liga (home)', () => {
  it('cada momento da semana faz subir um lugar, do 5.º ao 1.º', () => {
    expect(CLIMB.map((_, i) => climbMe(i).rank)).toEqual([5, 4, 3, 2, 1]);
  });
  it('usa o XP das regras da app', () => {
    expect(CLIMB.map((c) => c.xp)).toEqual([0, 86, 15, 100, 25]);
    expect(climbBoard(0)).toHaveLength(5);
  });
});
