/** R69 — O que se pode fazer com uma pessoa encontrada na pesquisa de Amigos (puro, testado). */
export type FriendState = { kind: 'none' } | { kind: 'incoming'; friendshipId: string } | { kind: 'outgoing' } | { kind: 'friends' };

export interface FriendshipLite {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: 'PENDING' | 'ACCEPTED';
}

export function friendStateOf(viewerId: string, f: FriendshipLite | undefined): FriendState {
  if (!f) return { kind: 'none' };
  if (f.status === 'ACCEPTED') return { kind: 'friends' };
  return f.requesterId === viewerId ? { kind: 'outgoing' } : { kind: 'incoming', friendshipId: f.id };
}

/** Amigos por ordem alfabética (sem acentos nem maiúsculas a contar). */
export function byName<T extends { displayName: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => a.displayName.localeCompare(b.displayName, undefined, { sensitivity: 'base' }));
}
