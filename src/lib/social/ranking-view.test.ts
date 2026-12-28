import { describe, expect, it } from 'vitest';
import { myStanding, podiumSplit, repeatedNames } from './ranking-view';
import { rankLeague } from './leagues';

const board = (xps: number[], meAt = -1) => rankLeague(xps.map((xp, i) => ({ name: `P${i}`, xp, userId: `u${i}` }))).map((r) => ({ ...r, me: r.userId === `u${meAt}` }));

describe('R69 ranking', () => {
  it('pódio só com 3 pessoas com XP', () => {
    expect(podiumSplit(board([])).podium).toEqual([]);
    const two = board([50, 20, 0]);
    expect(podiumSplit(two).podium).toEqual([]);
    expect(podiumSplit(two).rest).toHaveLength(3);
    const three = board([50, 20, 10, 5]);
    expect(podiumSplit(three).podium.map((r) => r.rank)).toEqual([1, 2, 3]);
    expect(podiumSplit(three).rest.map((r) => r.rank)).toEqual([4]);
  });

  it('empates mantêm as posições calculadas', () => {
    const tie = board([50, 50, 20, 20, 5]);
    const { podium, rest } = podiumSplit(tie);
    expect(podium.map((r) => r.rank)).toEqual([1, 1, 3]);
    expect(rest.map((r) => r.rank)).toEqual([3, 5]);
  });

  it('sem pódio quando falta um lugar do pódio (pessoa bloqueada escondida)', () => {
    const rows = board([88, 85, 80, 70]).filter((r) => r.rank !== 2);
    expect(podiumSplit(rows).podium).toEqual([]);
    expect(podiumSplit(rows).rest).toHaveLength(3);
  });

  it('XP em falta para o lugar acima', () => {
    expect(myStanding(board([100, 80, 56, 50], 3))).toEqual({ kind: 'behind', rank: 4, total: 4, gap: 6, aboveRank: 3 });
    expect(myStanding(board([100, 80], 0))).toEqual({ kind: 'first', rank: 1, total: 2 });
    // Empatado com quem está acima: falta chegar a quem tem mais XP.
    expect(myStanding(board([100, 60, 60], 2))).toMatchObject({ kind: 'behind', rank: 2, gap: 40, aboveRank: 1 });
    expect(myStanding(board([100, 0], 1))).toMatchObject({ gap: 100, aboveRank: 1 });
    expect(myStanding(board([10, 5]))).toBeNull();
  });

  it('nomes repetidos', () => {
    expect([...repeatedNames([{ name: 'Ana' }, { name: 'Rui' }, { name: 'Ana' }])]).toEqual(['Ana']);
  });
});
