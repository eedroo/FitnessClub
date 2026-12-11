import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { getCoachContext } from '@/lib/coach/server';
import { displayName } from '@/lib/coach/notify';
import { getConfig } from '@/lib/config/server';
import { exerciseName } from '@/lib/fitness/library';
import { BodyHeader } from '@/components/body/BodyHeader';
import { TicketForm } from '@/components/coach/TicketForm';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.tickets');
  return { title: t('newTitle') };
}

/** «Dúvida para o coach» sobre um exercício (a partir da sessão ou do detalhe do exercício). Só com coach ativo. */
export default async function NewTicketPage({ searchParams }: { searchParams: { exercise?: string; session?: string } }) {
  const { userId, locale } = await bodyPage();
  const ctx = await getCoachContext(userId);
  const exerciseId = (searchParams.exercise ?? '').slice(0, 191);
  if (!ctx.studentLink || !exerciseId) notFound();
  const [t, ex, coach, cfg] = await Promise.all([
    getTranslations('coach.tickets'),
    db.exercise.findFirst({ where: { id: exerciseId, OR: [{ source: 'LIBRARY' }, { ownerId: userId }] }, select: { id: true, names: true } }),
    displayName(ctx.studentLink.coachId),
    getConfig(),
  ]);
  if (!ex) notFound();
  const name = exerciseName(ex.names as Record<string, string>, locale);
  return (
    <>
      <BodyHeader title={t('newTitle')} backHref={searchParams.session ? '/session' : `/exercises/${encodeURIComponent(ex.id)}`} historyBack />
      <div className="mg-body-shell__main">
        <p className="mg-coach-hint">{t('newIntro', { exercise: name, coach })}</p>
        <TicketForm
          userId={userId}
          exerciseId={ex.id}
          sessionId={searchParams.session?.slice(0, 40)}
          limits={{ imageMaxBytes: cfg.coach.imageMaxBytes, videoMaxBytes: cfg.coach.videoMaxBytes, videoMaxSec: cfg.coach.videoMaxSec }}
        />
      </div>
    </>
  );
}
