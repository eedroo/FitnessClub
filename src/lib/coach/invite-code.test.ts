import { describe, expect, it } from 'vitest';
import { newInviteCode, newInviteToken, normalizeInviteCode } from './invite-code';

describe('código do convite', () => {
  it('8 caracteres sem ambíguos', () => {
    for (let i = 0; i < 50; i++) expect(newInviteCode()).toMatch(/^[A-HJKMNP-Z2-9]{8}$/);
    expect(newInviteToken().length).toBeGreaterThanOrEqual(30);
  });
  it('normaliza o que a pessoa escreve', () => {
    expect(normalizeInviteCode(' abcd-efgh ')).toBe('ABCDEFGH');
    expect(normalizeInviteCode('ABCD EFG')).toBeNull();
    expect(normalizeInviteCode('ABCDEFG0')).toBeNull();
  });
});
