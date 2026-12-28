import { describe, expect, it } from 'vitest';
import { groupInvites, inviteAction, inviteGroup, isFull, samePlace, type InviteLite } from './invite-view';

const NOW = Date.parse('2026-12-28T10:00:00Z');
const inv = (o: Partial<InviteLite> = {}): InviteLite => ({ id: 'i', startsAt: '2026-12-30T08:00:00.000Z', canceled: false, mine: false, myStatus: null, going: 1, maxPeople: null, ...o });

describe('R70 lista de treinos marcados', () => {
  it('cada treino no seu grupo', () => {
    expect(inviteGroup(inv({ myStatus: 'INVITED' }))).toBe('invited');
    expect(inviteGroup(inv({ mine: true }))).toBe('going');
    expect(inviteGroup(inv({ myStatus: 'GOING' }))).toBe('going');
    expect(inviteGroup(inv({ myStatus: 'REQUESTED' }))).toBe('going');
    expect(inviteGroup(inv())).toBe('open');
    expect(inviteGroup(inv({ myStatus: 'DECLINED' }))).toBe('gone');
    expect(inviteGroup(inv({ mine: true, canceled: true }))).toBe('gone');
  });

  it('grupos pela ordem certa e datas por ordem dentro de cada um', () => {
    const list = [
      inv({ id: 'open2', startsAt: '2027-01-03T08:00:00.000Z' }),
      inv({ id: 'gone', canceled: true, startsAt: '2026-12-29T08:00:00.000Z' }),
      inv({ id: 'open1', startsAt: '2026-12-29T08:00:00.000Z' }),
      inv({ id: 'host', mine: true }),
      inv({ id: 'inv', myStatus: 'INVITED', startsAt: '2027-01-10T08:00:00.000Z' }),
    ];
    const g = groupInvites(list);
    expect(g.map((x) => x.group)).toEqual(['invited', 'going', 'open', 'gone']);
    expect(g[2]!.items.map((i) => i.id)).toEqual(['open1', 'open2']);
    expect(groupInvites([inv()]).map((x) => x.group)).toEqual(['open']);
  });
});

describe('R70 botão do treino aberto', () => {
  const act = (o: Partial<InviteLite>, canAsk = true) => inviteAction(inv(o), { now: NOW, canAsk });
  it('um botão por estado', () => {
    expect(act({ myStatus: 'INVITED' })).toEqual({ button: 'answer', block: null });
    expect(act({})).toEqual({ button: 'ask', block: null });
    expect(act({}, false)).toEqual({ button: null, block: null });
    expect(act({ myStatus: 'REQUESTED' })).toEqual({ button: 'withdraw', block: null });
    expect(act({ myStatus: 'GOING' })).toEqual({ button: 'leave', block: null });
    expect(act({ myStatus: 'DECLINED' })).toEqual({ button: 'ask', block: null });
    expect(act({ mine: true })).toEqual({ button: null, block: null });
  });

  it('cheio, passado ou cancelado diz porquê', () => {
    expect(isFull({ going: 6, maxPeople: 6 })).toBe(true);
    expect(isFull({ going: 5, maxPeople: 6 })).toBe(false);
    expect(isFull({ going: 50, maxPeople: null })).toBe(false);
    expect(act({ going: 6, maxPeople: 6 })).toEqual({ button: null, block: 'full' });
    expect(act({ going: 6, maxPeople: 6, myStatus: 'INVITED' })).toEqual({ button: null, block: 'full' });
    // Quem já vai ou pediu pode sempre sair, mesmo cheio.
    expect(act({ going: 6, maxPeople: 6, myStatus: 'GOING' })).toEqual({ button: 'leave', block: null });
    expect(act({ startsAt: '2026-12-28T09:00:00.000Z', myStatus: 'GOING' })).toEqual({ button: null, block: 'past' });
    expect(act({ canceled: true, myStatus: 'GOING' })).toEqual({ button: null, block: 'canceled' });
  });

  it('pinos no mesmo sítio', () => {
    const pins = [{ id: 'a', lat: 38.7, lng: -9.1 }, { id: 'b', lat: 38.7, lng: -9.1 }, { id: 'c', lat: 38.8, lng: -9.1 }];
    expect(samePlace(pins, { lat: 38.7, lng: -9.1 }).map((p) => p.id)).toEqual(['a', 'b']);
  });
});
