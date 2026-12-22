/**
 * Convite do admin para alguém se tornar coach (R37). Puro: decide o que o link mostra a quem o abre (testado em
 * signup-invite.test.ts). Um link por pessoa, usado uma vez; quem já é coach verificado não o gasta.
 */
export interface SignupInviteFacts {
  usedAt: Date | null;
  usedById: string | null;
  revokedAt: Date | null;
}

/**
 * - `invalid`: não existe, foi revogado ou outra pessoa já o usou;
 * - `login`: válido, sem sessão (criar conta ou entrar);
 * - `already_coach`: quem abre já é coach verificado (o convite fica por usar);
 * - `accept`: válido e por usar: «Aceitar convite»;
 * - `apply`: já aceite por quem abre: enviar o documento (ou ver o estado do pedido).
 */
export type SignupInviteView = 'invalid' | 'login' | 'already_coach' | 'accept' | 'apply';

export function signupInviteView(
  invite: SignupInviteFacts | null,
  viewerId: string | null,
  viewerCoachStatus: 'PENDING' | 'VERIFIED' | 'REJECTED' | null,
): SignupInviteView {
  if (invite?.usedById && viewerId && invite.usedById === viewerId) return viewerCoachStatus === 'VERIFIED' ? 'already_coach' : 'apply';
  if (!invite || invite.revokedAt || invite.usedAt) return 'invalid';
  if (!viewerId) return 'login';
  if (viewerCoachStatus === 'VERIFIED') return 'already_coach';
  return 'accept';
}

/** Token do link: só letras, números, `_` e `-` (o mesmo formato dos convites de aluno). */
export const SIGNUP_TOKEN_RE = /^[\w-]{20,80}$/;
