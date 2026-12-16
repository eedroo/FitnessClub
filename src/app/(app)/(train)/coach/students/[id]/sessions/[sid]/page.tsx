import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { requireStudentAccess } from '@/lib/coach/server';
import { getSessionSummary } from '@/lib/fitness/queries';
import { displayName } from '@/lib/coach/notify';
import { BodyHeader } from '@/components/body/BodyHeader';
import { SessionSummary } from '@/components/body/SessionSummary';
import { CoachComments } from '@/components/coach/CoachComments';
import { SessionCommentForm } from '@/components/coach/SessionCommentForm';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('fitness.summary');
  return { title: t('title') };
}

/** Treino do aluno visto pelo coach (séries e recordes) e comentário (só com vínculo ativo e consentimento). */
export default async function CoachSessionPage({ params }: { params: { id: string; sid: string } }) {
  const { userId, locale } = await bodyPage();
  const studentId = params.id.slice(0, 40);
  await requireStudentAccess(userId, studentId);
  const [t, tc, summary, name, me] = await Promise.all([
    getTranslations('fitness'),
    getTranslations('coach.comments'),
    getSessionSummary(studentId, params.sid.slice(0, 40), locale),
    displayName(studentId),
    db.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
  ]);
  if (!summary) notFound();
  return (
    <>
      <BodyHeader title={summary.name ?? t('sessions.free')} backHref={`/coach/students/${studentId}?tab=workouts`} backLabel={name} />
      <div className="mg-body-shell__main">
        <SessionSummary summary={summary} fresh={false} />
        <CoachComments sessionId={summary.id} viewer="coach" tz={me?.timezone ?? 'UTC'} />
        <h2 className="mg-body-section-title">{tc('add')}</h2>
        <SessionCommentForm sessionId={summary.id} />
      </div>
    </>
  );
}
