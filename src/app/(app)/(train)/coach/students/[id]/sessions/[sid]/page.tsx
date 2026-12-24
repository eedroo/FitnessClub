import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { bodyPage } from '@/lib/fitness/page';
import { requireStudentAccess } from '@/lib/coach/server';
import { getSessionSummary } from '@/lib/fitness/queries';
import { displayName } from '@/lib/coach/notify';
import { BodyHeader } from '@/components/body/BodyHeader';
import { SessionSummary } from '@/components/body/SessionSummary';
import { ThreadLink } from '@/components/coach/ThreadLink';
import { SessionReviewNote } from '@/components/coach/SessionReviewNote';
import { sessionReviews } from '@/lib/coach/session-review-server';
import { timeUnit } from '@/lib/fitness/duration';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('fitness.summary');
  return { title: t('title') };
}

/** Treino do aluno visto pelo coach (séries e recordes) e comentário (só com vínculo ativo e consentimento). */
export default async function CoachSessionPage({ params }: { params: { id: string; sid: string } }) {
  const { userId, locale } = await bodyPage();
  const studentId = params.id.slice(0, 40);
  await requireStudentAccess(userId, studentId);
  const [t, tc, summary, name] = await Promise.all([
    getTranslations('fitness'),
    getTranslations('coach.comments'),
    getSessionSummary(studentId, params.sid.slice(0, 40), locale),
    displayName(studentId),
  ]);
  if (!summary) notFound();
  // Visão do coach: alvo de cada exercício, o que a app sugeria, o resultado e a próxima sugestão.
  const reviews = await sessionReviews(summary);
  const units = new Map(summary.byExercise.map((g) => [g.exercise.id, timeUnit(g.exercise)]));
  const notes = Object.fromEntries(Object.entries(reviews).map(([id, r]) => [id, <SessionReviewNote key={id} review={r} unit={units.get(id)} />]));
  return (
    <>
      <BodyHeader title={summary.name ?? t('sessions.free')} backHref={`/coach/students/${studentId}?tab=workouts`} backLabel={name} />
      <div className="mg-body-shell__main">
        <SessionSummary summary={summary} fresh={false} coach={{ studentId, reviews: notes }} />
        {/* R55: comentar abre a conversa do treino (o formulário e a sugestão da IA passaram para lá). */}
        <h2 className="mg-body-section-title">{tc('title')}</h2>
        <ThreadLink sessionId={summary.id} viewer="coach" />
      </div>
    </>
  );
}
