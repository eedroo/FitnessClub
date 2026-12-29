import 'server-only';
import { db } from '@/lib/db';

/**
 * R84 — Sinais para o estado dos serviços, guardados em `AppSetting` (sem migração): a tarefa de hora a hora deixa a
 * hora a que correu; os emails deixam a hora do último envio bom e da última falha (sem destinatário). Nunca lança.
 */
export const HEALTH_JOBS = 'health:jobs';
export const HEALTH_EMAIL = 'health:email';

export interface JobsSignal {
  at: string;
  job: string;
}
export interface EmailSignal {
  okAt?: string;
  failAt?: string;
  error?: string;
}

async function merge(key: string, patch: Record<string, string>): Promise<void> {
  try {
    const row = await db.appSetting.findUnique({ where: { key } });
    const value = { ...((row?.value as Record<string, string> | null) ?? {}), ...patch };
    await db.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
  } catch (err) {
    console.warn(`[health] ${key}:`, err instanceof Error ? err.message : err);
  }
}

export function markJobRan(job: string, at = new Date()): Promise<void> {
  return merge(HEALTH_JOBS, { at: at.toISOString(), job });
}

/** Tira emails e corta: o erro do serviço pode trazer o destinatário. */
export function cleanError(message: string): string {
  return message.replace(/[^\s@<>"']+@[^\s@<>"']+/g, '…').slice(0, 160);
}

export function markEmail(ok: boolean, error?: string, at = new Date()): Promise<void> {
  return merge(HEALTH_EMAIL, ok ? { okAt: at.toISOString() } : { failAt: at.toISOString(), error: cleanError(error ?? 'Erro') });
}

export async function readSignals(): Promise<{ jobs: JobsSignal | null; email: EmailSignal | null }> {
  const rows = await db.appSetting.findMany({ where: { key: { in: [HEALTH_JOBS, HEALTH_EMAIL] } } });
  const get = <T,>(k: string) => (rows.find((r) => r.key === k)?.value as T | undefined) ?? null;
  return { jobs: get<JobsSignal>(HEALTH_JOBS), email: get<EmailSignal>(HEALTH_EMAIL) };
}
