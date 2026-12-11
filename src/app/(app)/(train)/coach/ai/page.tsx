import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { getCoachContext } from '@/lib/coach/server';
import { formatDayMonth, fromDbDate } from '@/lib/dates';
import { BodyHeader } from '@/components/body/BodyHeader';
import { RetroQueue } from '@/components/coach/RetroQueue';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.ai.queue');
  return { title: t('title') };
}

/** Fila de aprovação: retrospetivas da IA para cada aluno. Nada chega ao aluno sem o coach aprovar. */
export default async function CoachAiQueuePage() {
  const { userId, locale } = await bodyPage();
  const ctx = await getCoachContext(userId);
  if (!ctx.profile || !ctx.visible) notFound();
  const [t, rows] = await Promise.all([
    getTranslations('coach.ai.queue'),
    db.aiRequest.findMany({
      where: { coachId: userId, kind: 'COACH_RETRO', status: 'DONE', approvedAt: null, user: { studentLinks: { some: { coachId: userId, status: 'ACTIVE' } } } },
      orderBy: [{ weekStart: 'desc' }, { createdAt: 'asc' }],
      take: 60,
      select: { id: true, result: true, weekStart: true, user: { select: { name: true, socialProfile: { select: { displayName: true } } } } },
    }),
  ]);
  return (
    <>
      <BodyHeader title={t('title')} backHref="/coach" backLabel={t('back')} />
      <div className="mg-body-shell__main">
        <p className="mg-coach-hint">{t('hint')}</p>
        <RetroQueue
          items={rows.map((r) => ({
            id: r.id,
            studentName: r.user.socialProfile?.displayName || r.user.name || '—',
            message: (r.result as { message?: string } | null)?.message ?? '',
            week: r.weekStart ? formatDayMonth(fromDbDate(r.weekStart), locale) : '',
          }))}
        />
      </div>
    </>
  );
}
