import 'server-only';
import { db } from '@/lib/db';
import { coachNotification } from '@/lib/notifications/content';
import { pushToUser } from '@/lib/notifications/send';
import { isNoticeKey, type NoticeKey } from './notices';

/** R56: com `notice`, o push também fica guardado nos Avisos do coach (mesmo com as notificações desligadas). */
export interface NoticeOpts {
  linkId?: string | null;
  key?: NoticeKey; // chave do aviso, se for outra que a do push (ex.: a resposta a um comentário sai como «chat»)
  data?: Record<string, string | number>; // dados do aviso, se forem outros que os do push
}

/** Aviso push do Módulo Coach na língua de quem recebe. `tag` agrupa (o seguinte substitui o anterior). */
export async function notifyCoach(userId: string, key: string, url: string, params: Record<string, string | number> = {}, tag?: string, notice?: NoticeOpts): Promise<void> {
  const u = await db.user.findUnique({ where: { id: userId }, select: { locale: true } });
  if (!u) return;
  const noticeKey = notice ? (notice.key ?? key) : null;
  if (noticeKey && isNoticeKey(noticeKey)) {
    await db.coachNotice
      .create({ data: { coachId: userId, linkId: notice?.linkId ?? null, key: noticeKey, data: notice?.data ?? params, url } })
      .catch((e) => console.error('[coach-notice]', e));
  }
  await pushToUser(userId, { ...coachNotification(u.locale, key, url, params), tag: tag ?? `coach-${key}` }).catch(() => 0);
}

/** Nome a mostrar (perfil social, senão o nome da conta). */
export async function displayName(userId: string): Promise<string> {
  const u = await db.user.findUnique({ where: { id: userId }, select: { name: true, socialProfile: { select: { displayName: true } } } });
  return u?.socialProfile?.displayName || u?.name || '—';
}
