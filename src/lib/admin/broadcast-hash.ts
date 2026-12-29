import { createHash } from 'node:crypto';
import { BROADCAST_LOCALES, type BroadcastContent } from './broadcast';

/** R85 — Impressão digital do que vai sair (texto nas três línguas e página): mudar uma vírgula pede outro teste. Só no servidor (node:crypto). */
export function broadcastHash(content: BroadcastContent, page: string): string {
  const norm = BROADCAST_LOCALES.map((l) => [l, content[l].title.trim(), content[l].body.trim()]);
  return createHash('sha256').update(JSON.stringify({ norm, page })).digest('hex');
}
