import { describe, expect, it } from 'vitest';
import { byName, friendStateOf } from './friend-state';

describe('R69 estado na pesquisa de amigos', () => {
  const f = (requesterId: string, addresseeId: string, status: 'PENDING' | 'ACCEPTED') => ({ id: 'f1', requesterId, addresseeId, status });
  it('cada estado tem a sua ação', () => {
    expect(friendStateOf('me', undefined)).toEqual({ kind: 'none' });
    expect(friendStateOf('me', f('me', 'o', 'PENDING'))).toEqual({ kind: 'outgoing' });
    expect(friendStateOf('me', f('o', 'me', 'PENDING'))).toEqual({ kind: 'incoming', friendshipId: 'f1' });
    expect(friendStateOf('me', f('o', 'me', 'ACCEPTED'))).toEqual({ kind: 'friends' });
    expect(friendStateOf('me', f('me', 'o', 'ACCEPTED'))).toEqual({ kind: 'friends' });
  });
  it('amigos por ordem alfabética sem contar acentos', () => {
    expect(byName([{ displayName: 'Rui' }, { displayName: 'ana' }, { displayName: 'Álvaro' }]).map((x) => x.displayName)).toEqual(['Álvaro', 'ana', 'Rui']);
  });
});
