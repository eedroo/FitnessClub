/**
 * R81 — Guardar logo (interruptores e escolhas): mostra o valor novo, guarda e, se falhar (erro devolvido ou
 * exceção, por exemplo sem rede), volta ao anterior e devolve a chave da mensagem a mostrar. Puro.
 */
export type SaveResult = { ok: true } | { ok: false; error?: string; formError?: string };

export async function saveOptimistic<T>(next: T, prev: T, apply: (v: T) => void, save: (v: T) => Promise<SaveResult>): Promise<string | null> {
  apply(next);
  try {
    const res = await save(next);
    if (res.ok) return null;
    apply(prev);
    return res.error ?? res.formError ?? 'common.errors.generic';
  } catch {
    apply(prev);
    // Sem rede o pedido nem chega ao servidor: diz isso, em vez do erro genérico.
    return typeof navigator !== 'undefined' && navigator.onLine === false ? 'settings.list.saveOffline' : 'common.errors.generic';
  }
}
