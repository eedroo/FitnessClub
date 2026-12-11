import { getLocale, getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { formatInstant } from '@/lib/dates';
import { isAppLocale } from '@/i18n/locales';
import { displayName } from '@/lib/coach/notify';

/**
 * Comentários do coach num treino. O aluno vê-os sempre no resumo (mesmo depois do vínculo terminar: são dele);
 * marca-os como vistos quando abre o resumo.
 */
export async function CoachComments({ sessionId, viewer, tz, markSeen = false }: { sessionId: string; viewer: 'student' | 'coach'; tz: string; markSeen?: boolean }) {
  const comments = await db.coachComment.findMany({ where: { sessionId }, orderBy: { createdAt: 'asc' }, select: { id: true, text: true, createdAt: true, seenAt: true, link: { select: { coachId: true } } } });
  if (!comments.length) return null;
  if (markSeen && comments.some((c) => !c.seenAt)) await db.coachComment.updateMany({ where: { sessionId, seenAt: null }, data: { seenAt: new Date() } });
  const [t, raw] = await Promise.all([getTranslations('coach.comments'), getLocale()]);
  const locale = isAppLocale(raw) ? raw : 'pt-PT';
  const names = new Map<string, string>();
  for (const c of comments) if (!names.has(c.link.coachId)) names.set(c.link.coachId, await displayName(c.link.coachId));
  return (
    <section className="mg-coach-comments" aria-label={t('title')}>
      <h2 className="mg-body-section-title">{viewer === 'student' ? t('fromCoach') : t('title')}</h2>
      <ul className="mg-coach-comments__list">
        {comments.map((c) => (
          <li key={c.id} className="mg-coach-comments__item">
            <span className="mg-coach-comments__who">
              {names.get(c.link.coachId)} · {formatInstant(c.createdAt.toISOString(), tz, locale, 'date')}
            </span>
            <p className="mg-coach-comments__text">{c.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
