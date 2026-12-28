import type { Metadata } from 'next';
import Link from '@/components/ui/Link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { ticketAccess, ticketThread } from '@/lib/coach/tickets';
import { displayName } from '@/lib/coach/notify';
import { getConfig } from '@/lib/config/server';
import { previousByExercise } from '@/lib/fitness/queries';
import { formatDayMonth, formatInstant } from '@/lib/dates';
import { intlLocale } from '@/i18n/locales';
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
  // R64: a última vez que o aluno fez o exercício (para o coach, o histórico do aluno).
  const last = (await previousByExercise(thread.studentId, [thread.exerciseId], new Date())).get(thread.exerciseId) ?? null;
  const tz = me?.timezone ?? 'UTC';
  const history = access.isCoach ? `/coach/students/${thread.studentId}/exercises/${encodeURIComponent(thread.exerciseId)}` : `/exercises/${encodeURIComponent(thread.exerciseId)}`;
  const kg = new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 1 });
  const best = last?.sets.reduce<(typeof last.sets)[number] | null>((b, x) => (!b || (x.weightGrams ?? 0) > (b.weightGrams ?? 0) ? x : b), null);
  const bestLabel = !best
    ? ''
    : best.weightGrams
      ? t('bestKg', { kg: kg.format(best.weightGrams / 1000), reps: best.reps ?? 0 })
      : best.durationSec
        ? t('bestSec', { sec: best.durationSec })
        : t('bestReps', { reps: best.reps ?? 0 });
  return (
    <>
      <BodyHeader title={thread.exerciseName} backHref={access.isCoach ? '/coach/inbox?tab=questions' : '/tickets'} backLabel={t('title')} />
      <div className="mg-body-shell__main">
        <Link href={history} className="mg-ticket-top">
          <span className="mg-ticket-top__text">
            <span className="mg-ticket-top__name">{thread.exerciseName}</span>
            <span className="mg-ticket-top__meta">
              {last ? t('lastTime', { date: formatDayMonth(last.date, locale), n: last.sets.length, best: bestLabel }) : access.isCoach ? t('neverStudent', { name: student }) : t('neverMine')}
            </span>
          </span>
          <span className="mg-ticket-top__link">{access.isCoach ? t('studentHistory') : t('myHistory')}</span>
        </Link>
        <p className="mg-ticket__state">
          <span className={`mg-coach-status mg-coach-status--${thread.status === 'RESOLVED' ? 'verified' : thread.status === 'ANSWERED' ? 'pending' : 'rejected'}`}>{t(`status.${thread.status}`)}</span>
          {thread.status === 'RESOLVED' && thread.resolvedAt && <span>{t('resolvedOn', { when: formatInstant(thread.resolvedAt.toISOString(), tz, locale, 'date') })}</span>}
        </p>
        <TicketThread entries={thread.entries} studentName={student} coachName={coach} tz={tz} />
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
