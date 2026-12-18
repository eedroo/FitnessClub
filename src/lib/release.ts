/**
 * Novidades da versão: ao abrir o app, quem ainda não viu a versão atual recebe o diálogo das novidades (uma vez por
 * conta; «Agora não» também conta como visto). Contas novas já nascem com a versão vista. Puro.
 */
export const CURRENT_RELEASE = '1.1';

export function releasePending(seen: string | null | undefined): boolean {
  return seen !== CURRENT_RELEASE;
}
