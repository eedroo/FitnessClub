import { describe, expect, it } from 'vitest';
import { aroundMe, leagueOf, podium, rankLeague } from './leagues';

describe('ligas semanais', () => {
  it('liga pelo nível', () => {
    expect(leagueOf(1)).toBe('bronze');
    expect(leagueOf(5)).toBe('bronze');
    expect(leagueOf(6)).toBe('silver');
    expect(leagueOf(11)).toBe('gold');
    expect(leagueOf(21)).toBe('platinum');
    expect(leagueOf(36)).toBe('diamond');
    expect(leagueOf(400)).toBe('diamond');
  });
  it('posição pelo XP da semana, empates na mesma posição', () => {
    const r = rankLeague([
      { userId: 'a', name: 'Ana', xp: 120 },
      { userId: 'b', name: 'Bia', xp: 300 },
      { userId: 'c', name: 'Caio', xp: 120 },
      { userId: 'd', name: 'Duda', xp: 0 },
    ]);
    expect(r.map((e) => [e.userId, e.rank])).toEqual([
      ['b', 1],
      ['a', 2],
      ['c', 2],
      ['d', 4],
    ]);
    expect(podium(r).map((e) => e.userId)).toEqual(['b', 'a', 'c']);
  });
  it('ninguém sobe ao pódio com 0 XP', () => {
    expect(podium(rankLeague([{ userId: 'a', name: 'A', xp: 0 }]))).toEqual([]);
  });
});

describe('aroundMe (R46: ranking aberto na Comunidade)', () => {
  const rows = (n: number, me: number) => Array.from({ length: n }, (_, i) => ({ rank: i + 1, me: i === me }));
  const ranks = (r: { rank: number }[]) => r.map((x) => x.rank);
  it('põe a pessoa ao centro', () => expect(ranks(aroundMe(rows(10, 4)))).toEqual([4, 5, 6]));
  it('no topo e no fim mostra as três da ponta', () => {
    expect(ranks(aroundMe(rows(10, 0)))).toEqual([1, 2, 3]);
    expect(ranks(aroundMe(rows(10, 9)))).toEqual([8, 9, 10]);
  });
  it('sem a pessoa, as primeiras; com poucas, todas', () => {
    expect(ranks(aroundMe(rows(10, -1)))).toEqual([1, 2, 3]);
    expect(ranks(aroundMe(rows(2, 1)))).toEqual([1, 2]);
  });
});
