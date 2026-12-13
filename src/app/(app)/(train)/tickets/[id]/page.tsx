import type { Metadata } from 'next';
import Link from '@/components/ui/Link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { ticketAccess, ticketThread } from '@/lib/coach/tickets';
import { displayName } from '@/lib/coach/notify';
import { getConfig } from '@/lib/config/server';
import { BodyHeader } from '@/components/body/BodyHeader';
import { TicketThread } from '@/components/coach/TicketThread';
import { TicketReply } from '@/components/coach/TicketReply';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.tickets');
  return { title: t('title') };
}

/** Um chamado (aluno e coach). O coach só com vínculo ativo; depois do fim, o aluno lê mas não responde. */
export default async function TicketPage({ params }: { params: { id: string } }) {
  const { userId, locale } = await bodyPage();
  const access = await ticketAccess(userId, params.id.slice(0, 40));
  if (!access) notFound();
  const [t, thread, student, coach, cfg, me] = await Promise.all([
    getTranslations('coach.tickets'),
    ticketThread(userId, access.ticket.id, locale),
    displayName(access.ticket.studentId),
    displayName(access.coachId),
    getConfig(),
    db.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
  ]);
  if (!thread) notFound();
  return (
    <>
      <BodyHeader title={thread.exerciseName} backHref={access.isCoach ? '/coach/tickets' : '/tickets'} backLabel={t('title')} />
      <div className="mg-body-shell__main">
        <p className="mg-coach-draft__state">
          <span className={`mg-coach-status mg-coach-status--${thread.status === 'RESOLVED' ? 'verified' : thread.status === 'ANSWERED' ? 'pending' : 'rejected'}`}>{t(`status.${thread.status}`)}</span>
          <Link href={`/exercises/${encodeURIComponent(thread.exerciseId)}`} className="mg-coach-hint">
            {t('seeExercise')}
          </Link>
        </p>
        <TicketThread entries={thread.entries} studentName={student} coachName={coach} tz={me?.timezone ?? 'UTC'} />
        {access.canWrite ? (
          <TicketReply
            ticketId={thread.id}
            userId={userId}
            resolved={thread.status === 'RESOLVED'}
            photoOnly={access.isCoach}
            limits={{ imageMaxBytes: cfg.coach.imageMaxBytes, videoMaxBytes: cfg.coach.videoMaxBytes, videoMaxSec: cfg.coach.videoMaxSec }}
          />
        ) : (
          <p className="mg-coach-hint">{t('ended')}</p>
        )}
      </div>
    </>
  );
}
