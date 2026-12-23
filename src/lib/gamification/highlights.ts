import { BADGES, type BadgeState } from './badges';
import type { StrengthTier } from './strength';

export type Highlight = { kind: 'badge'; id: BadgeState['id']; earnedOn: string } | { kind: 'tier'; exerciseId: string; tier: StrengthTier };

const TIER_ORDER: StrengthTier[] = ['diamond', 'platinum', 'gold', 'silver', 'bronze'] as StrengthTier[];

/**
 * R48 — Os três destaques do perfil de outra pessoa: o emblema mais difícil ganho em cada tipo (treinos, recordes,
 * semanas, séries), os mais difíceis primeiro, e — se a pessoa mostra a força — a melhor medalha de força no fim.
 */
export function profileHighlights(badges: BadgeState[], tiers: { exerciseId: string; tier: StrengthTier | null }[] = [], n = 3): Highlight[] {
  const byId = new Map(BADGES.map((b, i) => [b.id, { ...b, i }]));
  const bestPerKind = new Map<string, { b: BadgeState; rank: number; i: number }>();
  for (const b of badges) {
    if (!b.earnedOn) continue;
    const def = byId.get(b.id);
    if (!def) continue;
    // Dificuldade relativa dentro do tipo (0 = o primeiro, 1 = o último).
    const same = BADGES.filter((x) => x.kind === def.kind);
    const rank = same.length > 1 ? same.findIndex((x) => x.id === b.id) / (same.length - 1) : 1;
    const cur = bestPerKind.get(def.kind);
    if (!cur || rank > cur.rank) bestPerKind.set(def.kind, { b, rank, i: def.i });
  }
  const list: Highlight[] = [...bestPerKind.values()]
    .sort((a, b) => b.rank - a.rank || (b.b.earnedOn ?? '').localeCompare(a.b.earnedOn ?? '') || a.i - b.i)
    .map((x) => ({ kind: 'badge' as const, id: x.b.id, earnedOn: x.b.earnedOn! }));
  const best = tiers.filter((t) => t.tier).sort((a, b) => TIER_ORDER.indexOf(a.tier!) - TIER_ORDER.indexOf(b.tier!))[0];
  if (best) return [...list.slice(0, n - 1), { kind: 'tier', exerciseId: best.exerciseId, tier: best.tier! }];
  return list.slice(0, n);
}
