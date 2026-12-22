import { describe, expect, it } from 'vitest';
import { signupInviteView, type SignupInviteFacts } from './signup-invite';

const open: SignupInviteFacts = { usedAt: null, usedById: null, revokedAt: null };
const used: SignupInviteFacts = { usedAt: new Date('2026-12-22'), usedById: 'ana', revokedAt: null };

describe('convite para coach', () => {
  it('sem sessão: criar conta ou entrar; inválido se não existe, revogado ou já usado', () => {
    expect(signupInviteView(open, null, null)).toBe('login');
    expect(signupInviteView(null, null, null)).toBe('invalid');
    expect(signupInviteView({ ...open, revokedAt: new Date() }, null, null)).toBe('invalid');
    expect(signupInviteView(used, null, null)).toBe('invalid');
  });
  it('com sessão: aceitar; quem já é coach verificado não gasta o convite', () => {
    expect(signupInviteView(open, 'bia', null)).toBe('accept');
    expect(signupInviteView(open, 'bia', 'REJECTED')).toBe('accept');
    expect(signupInviteView(open, 'bia', 'VERIFIED')).toBe('already_coach');
  });
  it('depois de aceitar: quem o usou envia o documento; para os outros fica inválido', () => {
    expect(signupInviteView(used, 'ana', 'PENDING')).toBe('apply');
    expect(signupInviteView(used, 'ana', 'REJECTED')).toBe('apply');
    expect(signupInviteView(used, 'ana', 'VERIFIED')).toBe('already_coach');
    expect(signupInviteView(used, 'bia', null)).toBe('invalid');
  });
});
