import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Ficheiros privados do Módulo Coach (puro: assinatura e caminhos; testado em private.test.ts).
 * O cliente nunca recebe o URL do Blob: recebe `/api/media/<id>?e=<expira>&s=<assinatura>`, válido por pouco tempo,
 * e a rota volta a verificar a sessão e a permissão em cada pedido.
 */
export { PRIVATE_TYPES, privatePath, privatePathKind, ownPrivateUrl } from './private-path';

function sig(secret: string, id: string, exp: number): string {
  return createHmac('sha256', `media:${secret}`).update(`${id}.${exp}`).digest('base64url');
}

/** Link assinado que expira (`ttlSec` a partir de `now`). */
export function signMediaUrl(secret: string, id: string, ttlSec: number, now = Date.now()): string {
  const exp = Math.floor(now / 1000) + ttlSec;
  return `/api/media/${encodeURIComponent(id)}?e=${exp}&s=${sig(secret, id, exp)}`;
}

/** Assinatura certa e ainda dentro do prazo. */
export function verifyMediaSig(secret: string, id: string, e: string | null, s: string | null, now = Date.now()): boolean {
  const exp = Number(e);
  if (!s || !Number.isInteger(exp) || exp * 1000 < now) return false;
  const want = Buffer.from(sig(secret, id, exp));
  const got = Buffer.from(s);
  return want.length === got.length && timingSafeEqual(want, got);
}
