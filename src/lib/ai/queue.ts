/**
 * Fila dos pedidos à IA (R32). Quando o modelo está sobrecarregado (429) ou fora do ar (5xx, tempo esgotado, rede),
 * o pedido não falha: fica PENDING com `retryAt` e o job tenta de novo sozinho, com esperas cada vez maiores. Só
 * erros que não passam com o tempo (pedido inválido, resposta que não valida, sem acesso) falham logo.
 */

/** Esperas entre tentativas, em minutos (≈ 29 h no total). Depois da última, o pedido falha de vez. */
export const AI_RETRY_MINUTES = [1, 3, 10, 20, 30, 60, 60, 120, 240, 480, 720] as const;

/** Margem para o job acordar à hora marcada antes de um pedido na fila ser dado como perdido. */
export const AI_QUEUE_SLACK_MS = 15 * 60_000;

/** Erros HTTP do modelo que passam com o tempo. */
export function isTransientStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

/** Espera antes da próxima tentativa, sabendo quantas já se fizeram; `null` = desistir. */
export function retryDelayMs(attempts: number): number | null {
  const m = AI_RETRY_MINUTES[attempts];
  return m === undefined ? null : m * 60_000;
}

/**
 * Um pedido PENDING ainda está vivo (a correr ou na fila)? Sem `retryAt`, conta desde a criação com `timeoutMs`;
 * na fila, até `retryAt` mais a margem (o job ainda pode estar a acordar ou a correr essa tentativa).
 */
export function pendingAlive(r: { createdAt: Date; retryAt?: Date | null }, now: Date, timeoutMs: number): boolean {
  if (r.retryAt) return now.getTime() <= r.retryAt.getTime() + Math.max(timeoutMs, AI_QUEUE_SLACK_MS);
  return now.getTime() - r.createdAt.getTime() < timeoutMs;
}

/** O mesmo que `pendingAlive`, como filtro do Prisma (pedidos PENDING ainda vivos). */
export function pendingAliveWhere(now: Date, timeoutMs: number) {
  return {
    status: 'PENDING' as const,
    OR: [
      { retryAt: null, createdAt: { gte: new Date(now.getTime() - timeoutMs) } },
      { retryAt: { gte: new Date(now.getTime() - Math.max(timeoutMs, AI_QUEUE_SLACK_MS)) } },
    ],
  };
}

/** Pedidos PENDING já perdidos (para os marcar como falhados). */
export function pendingStaleWhere(now: Date, timeoutMs: number) {
  return {
    status: 'PENDING' as const,
    OR: [
      { retryAt: null, createdAt: { lt: new Date(now.getTime() - timeoutMs) } },
      { retryAt: { lt: new Date(now.getTime() - Math.max(timeoutMs, AI_QUEUE_SLACK_MS)) } },
    ],
  };
}
