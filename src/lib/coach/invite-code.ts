import { randomBytes, randomInt } from 'node:crypto';

/** Código curto do convite: 8 caracteres sem os que se confundem (0/O, 1/I/L). Puro. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function newInviteCode(): string {
  return Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
}

export function newInviteToken(): string {
  return randomBytes(24).toString('base64url');
}

/** O que a pessoa escreveu → código (maiúsculas, sem espaços nem hífenes) ou null se não for um código válido. */
export function normalizeInviteCode(raw: string): string | null {
  const c = raw.toUpperCase().replace(/[\s-]+/g, '');
  return c.length === 8 && [...c].every((ch) => ALPHABET.includes(ch)) ? c : null;
}
