import { describe, expect, it } from 'vitest';
import { AI_RETRY_MINUTES, isTransientStatus, pendingAlive, retryDelayMs } from './queue';

describe('fila da IA', () => {
  it('429, 408 e 5xx passam com o tempo; 400/401/403/404 não', () => {
    expect([408, 429, 500, 503, 504].every(isTransientStatus)).toBe(true);
    expect([400, 401, 403, 404].some(isTransientStatus)).toBe(false);
  });

  it('esperas crescentes e depois desiste', () => {
    expect(retryDelayMs(0)).toBe(60_000);
    expect(retryDelayMs(AI_RETRY_MINUTES.length - 1)).toBe(720 * 60_000);
    expect(retryDelayMs(AI_RETRY_MINUTES.length)).toBeNull();
    const total = AI_RETRY_MINUTES.reduce((a, b) => a + b, 0);
    expect(total / 60).toBeGreaterThan(24);
  });

  it('pedido a correr: vivo até ao timeout desde a criação', () => {
    const now = new Date('2026-12-21T12:00:00Z');
    expect(pendingAlive({ createdAt: new Date('2026-12-21T11:58:00Z') }, now, 180_000)).toBe(true);
    expect(pendingAlive({ createdAt: new Date('2026-12-21T11:56:00Z') }, now, 180_000)).toBe(false);
  });

  it('pedido na fila: vivo até à próxima tentativa mais a margem, mesmo criado há horas', () => {
    const now = new Date('2026-12-21T12:00:00Z');
    const createdAt = new Date('2026-12-21T06:00:00Z');
    expect(pendingAlive({ createdAt, retryAt: new Date('2026-12-21T14:00:00Z') }, now, 180_000)).toBe(true);
    expect(pendingAlive({ createdAt, retryAt: new Date('2026-12-21T11:50:00Z') }, now, 180_000)).toBe(true);
    expect(pendingAlive({ createdAt, retryAt: new Date('2026-12-21T11:30:00Z') }, now, 180_000)).toBe(false);
  });
});
