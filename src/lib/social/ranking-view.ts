/**
 * R69 — Como se mostra o ranking (puro, testado). As regras (ligas, XP da semana, posições com empates) são as de
 * `leagues.ts` e não mudam: aqui só se decide o pódio, a lista e quanto falta para o lugar acima.
 */

export interface RankedRow {
  rank: number;
  xp: number;
  me: boolean;
}

/**
 * Pódio com os três primeiros, só com pelo menos três pessoas com XP nos três primeiros lugares (quem bloqueei some da
 * lista sem mudar as posições: sem 1.º, 2.º e 3.º à vista, não há pódio). A lista segue a partir do 4.º.
 */
export function podiumSplit<T extends RankedRow>(rows: T[]): { podium: T[]; rest: T[] } {
  const top = rows.slice(0, 3);
  if (top.length < 3 || top.some((r) => r.xp <= 0 || r.rank > 3)) return { podium: [], rest: rows };
  return { podium: rows.slice(0, 3), rest: rows.slice(3) };
}

export type MyStanding = { kind: 'first'; rank: number; total: number } | { kind: 'behind'; rank: number; total: number; gap: number; aboveRank: number } | null;

/** A minha posição e quantos XP faltam para o lugar acima (a pessoa com mais XP mais perto de mim). */
export function myStanding<T extends RankedRow>(rows: T[]): MyStanding {
  const i = rows.findIndex((r) => r.me);
  if (i < 0) return null;
  const me = rows[i]!;
  const total = rows.length;
  if (me.rank === 1) return { kind: 'first', rank: 1, total };
  const above = rows.slice(0, i).reverse().find((r) => r.xp > me.xp);
  if (!above) return { kind: 'first', rank: me.rank, total };
  return { kind: 'behind', rank: me.rank, total, gap: above.xp - me.xp, aboveRank: above.rank };
}

/** Nomes repetidos na lista: aí mostra-se também o @. */
export function repeatedNames(rows: { name: string }[]): Set<string> {
  const seen = new Map<string, number>();
  for (const r of rows) seen.set(r.name, (seen.get(r.name) ?? 0) + 1);
  return new Set([...seen].filter(([, n]) => n > 1).map(([name]) => name));
}
