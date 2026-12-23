import 'server-only';
import { db } from '@/lib/db';
import { hasEmail } from '@/lib/env';

/**
 * Como chega a recuperação de palavra-passe (R44/R45): «manual» (pedido no admin, que envia um link à mão) ou «email»
 * (Resend). Escolhido no admin; por defeito manual. Ter as variáveis do Resend não chega: o envio pode falhar (domínio
 * por verificar, chave de teste), por isso o email só é usado quando o admin o liga depois de testar.
 */
export type ResetMode = 'manual' | 'email';
export const RESET_MODE_KEY = 'password-reset:mode';

export async function getResetMode(): Promise<ResetMode> {
  const row = await db.appSetting.findUnique({ where: { key: RESET_MODE_KEY } });
  return (row?.value as { mode?: string } | null)?.mode === 'email' ? 'email' : 'manual';
}

/** A recuperação vai por email: o admin ligou-o e há Resend configurado. */
export async function resetByEmail(): Promise<boolean> {
  return hasEmail() && (await getResetMode()) === 'email';
}
