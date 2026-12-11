import 'server-only';
import { db } from '@/lib/db';
import { coachNotification } from '@/lib/notifications/content';
import { pushToUser } from '@/lib/notifications/send';

/** Aviso push do Módulo Coach na língua de quem recebe. `tag` agrupa (o seguinte substitui o anterior). */
export async function notifyCoach(userId: string, key: string, url: string, params: Record<string, string | number> = {}, tag?: string): Promise<void> {
  const u = await db.user.findUnique({ where: { id: userId }, select: { locale: true } });
  if (!u) return;
  await pushToUser(userId, { ...coachNotification(u.locale, key, url, params), tag: tag ?? `coach-${key}` }).catch(() => 0);
}

/** Nome a mostrar (perfil social, senão o nome da conta). */
export async function displayName(userId: string): Promise<string> {
  const u = await db.user.findUnique({ where: { id: userId }, select: { name: true, socialProfile: { select: { displayName: true } } } });
  return u?.socialProfile?.displayName || u?.name || '—';
}
