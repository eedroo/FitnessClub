import 'server-only';
import { db } from '@/lib/db';
import { adminEmails } from '@/lib/admin';
import { pushToUser } from '@/lib/notifications/send';

export const ALERT_GAP_MS = 60 * 60 * 1000;

/** No máximo um aviso por assunto e por hora. */
export function alertDue(lastSentAt: Date | null | undefined, now: Date): boolean {
  return !lastSentAt || now.getTime() - lastSentAt.getTime() >= ALERT_GAP_MS;
}

/**
 * R85 — Push para os admins (todas as contas de `ADMIN_EMAILS` com notificações): denúncia nova, pedido de
 * palavra-passe, coach por verificar e serviço parado. Um por assunto, no máximo um por hora. Nunca lança.
 */
export async function alertAdmins(kind: string, title: string, body: string, url: string, now = new Date()): Promise<number> {
  try {
    const emails = adminEmails();
    if (!emails.length) return 0;
    const last = await db.adminAlert.findUnique({ where: { kind } });
    if (!alertDue(last?.lastSentAt, now)) return 0;
    // Reclama a hora antes de enviar: dois pedidos ao mesmo tempo não mandam dois avisos.
    const { count } = await db.adminAlert.updateMany({ where: { kind, lastSentAt: last?.lastSentAt ?? new Date(0) }, data: { lastSentAt: now } });
    if (!count) {
      if (last) return 0;
      try {
        await db.adminAlert.create({ data: { kind, lastSentAt: now } });
      } catch {
        return 0;
      }
    }
    const admins = await db.user.findMany({ where: { email: { in: emails }, pushSubscriptions: { some: {} } }, select: { id: true } });
    const sent = await Promise.all(admins.map((a) => pushToUser(a.id, { title, body, url, tag: `admin-${kind}` }).catch(() => 0)));
    return sent.reduce((x, y) => x + y, 0);
  } catch (err) {
    console.warn('[admin] alerta:', err instanceof Error ? err.message : err);
    return 0;
  }
}
