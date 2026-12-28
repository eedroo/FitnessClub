/**
 * R70 — Como se mostram os treinos marcados (puro, testado): o grupo de cada um na lista, a ordem, e o botão
 * principal conforme o estado. As regras de quem vê e de quem pode ir continuam em `invites.ts` e nas ações.
 */

export type MyStatus = 'INVITED' | 'REQUESTED' | 'GOING' | 'DECLINED' | null;

export interface InviteLite {
  id: string;
  startsAt: string;
  canceled: boolean;
  mine: boolean;
  myStatus: MyStatus;
  going: number;
  maxPeople: number | null;
}

export type InviteGroup = 'invited' | 'going' | 'open' | 'gone';
export const INVITE_GROUPS: InviteGroup[] = ['invited', 'going', 'open', 'gone'];

/** Foste convidado · Vais (organizo, aceitei ou pedi) · De amigos e abertos · Cancelados e recusados. */
export function inviteGroup(i: InviteLite): InviteGroup {
  if (i.canceled || i.myStatus === 'DECLINED') return 'gone';
  if (i.mine || i.myStatus === 'GOING' || i.myStatus === 'REQUESTED') return 'going';
  if (i.myStatus === 'INVITED') return 'invited';
  return 'open';
}

/** Os grupos por esta ordem, só os que têm treinos; dentro de cada um, pela data. */
export function groupInvites<T extends InviteLite>(list: T[]): { group: InviteGroup; items: T[] }[] {
  return INVITE_GROUPS.map((group) => ({
    group,
    items: list.filter((i) => inviteGroup(i) === group).sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
  })).filter((g) => g.items.length > 0);
}

export const isFull = (i: Pick<InviteLite, 'going' | 'maxPeople'>) => i.maxPeople != null && i.going >= i.maxPeople;

export type InviteButton = 'answer' | 'ask' | 'withdraw' | 'leave' | null;
export type InviteBlock = 'canceled' | 'past' | 'full' | null;

/**
 * O botão principal de quem vê: «Vou» e «Não posso», «Quero ir», «Retirar o pedido» ou «Já não vou». Cancelado,
 * passado ou cheio: diz porquê e não há botão (quem já vai ou pediu pode sempre sair). O anfitrião não tem botão
 * principal (cancela no «…»).
 */
export function inviteAction(i: InviteLite, opts: { now: number; canAsk: boolean }): { button: InviteButton; block: InviteBlock } {
  if (i.canceled) return { button: null, block: 'canceled' };
  if (new Date(i.startsAt).getTime() < opts.now) return { button: null, block: 'past' };
  if (i.mine) return { button: null, block: null };
  if (i.myStatus === 'GOING') return { button: 'leave', block: null };
  if (i.myStatus === 'REQUESTED') return { button: 'withdraw', block: null };
  if (isFull(i)) return { button: null, block: 'full' };
  if (i.myStatus === 'INVITED') return { button: 'answer', block: null };
  return { button: opts.canAsk ? 'ask' : null, block: null };
}

/** Pinos no mesmo sítio (as coordenadas já vêm arredondadas a ~100 m) ficam juntos. */
export function samePlace<T extends { lat: number; lng: number }>(pins: T[], at: { lat: number; lng: number }): T[] {
  return pins.filter((p) => p.lat === at.lat && p.lng === at.lng);
}
