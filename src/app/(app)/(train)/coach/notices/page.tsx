import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { getCoachContext } from '@/lib/coach/server';
import { groupNotices, NOTICE_KEEP_DAYS } from '@/lib/coach/notices';
import { BodyHeader } from '@/components/body/BodyHeader';
import { CoachNoticeList } from '@/components/coach/CoachNoticeList';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.notices');
  return { title: t('title') };
}

/** R56 — Avisos do coach: Hoje, Esta semana e Antes (60 dias). Abrir a página marca todos como vistos. */
export default async function CoachNoticesPage() {
  const { userId, locale } = await bodyPage();
  const ctx = await getCoachContext(userId);
  if (!ctx.profile || !ctx.visible) notFound();
  const since = new Date(Date.now() - NOTICE_KEEP_DAYS * 86_400_000);
  const [t, me, rows] = await Promise.all([
    getTranslations('coach.notices'),
    db.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
    db.coachNotice.findMany({
      where: { coachId: userId, createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: { id: true, key: true, data: true, createdAt: true, seenAt: true, link: { select: { status: true } } },
    }),
  ]);
  if (rows.some((r) => !r.seenAt)) await db.coachNotice.updateMany({ where: { coachId: userId, seenAt: null }, data: { seenAt: new Date() } });
  const tz = me?.timezone ?? 'UTC';
  const groups = groupNotices(rows, tz);
  return (
    <>
      <BodyHeader title={t('title')} backHref="/coach" backLabel={t('back')} historyBack />
      <div className="mg-body-shell__main mg-todo-page">
        {groups.length ? (
          groups.map((g) => (
            <section key={g.bucket} className="mg-todo-group" aria-labelledby={`notices-${g.bucket}`}>
              <h2 id={`notices-${g.bucket}`} className="mg-todo-group__title">
                {t(`buckets.${g.bucket}`)}
              </h2>
              <CoachNoticeList rows={g.items} locale={locale} tz={tz} />
            </section>
          ))
        ) : (
          <p className="mg-coach-hint mg-todo-page__empty">{t('empty')}</p>
        )}
      </div>
    </>
  );
}
