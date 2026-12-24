import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { bodyPage } from '@/lib/fitness/page';
import { db } from '@/lib/db';
import { getSessionThread, markThreadRead } from '@/lib/coach/session-thread-server';
import { BodyHeader } from '@/components/body/BodyHeader';
import { SessionThreadView } from '@/components/coach/SessionThreadView';
import { ThreadComposer } from '@/components/coach/ThreadComposer';
import { aiCommentAllowed } from '@/lib/coach/permissions';
import { coachAiAvailable } from '@/lib/coach/ai';
import { isAdminEmail } from '@/lib/admin';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.thread');
  return { title: t('title') };
}

/**
 * R55 — Conversa do treino, igual para os dois lados. O acesso é verificado no servidor (`getSessionThread`): só o
 * dono do treino (com comentários) e o coach do vínculo. Abrir marca como lido.
 */
export default async function SessionConversationPage({ params }: { params: { id: string } }) {
  const { userId, locale } = await bodyPage();
  const thread = await getSessionThread(userId, params.id.slice(0, 40), locale);
  if (!thread) notFound();
  const [t, me] = await Promise.all([
    getTranslations('coach.thread'),
    db.user.findUnique({ where: { id: userId }, select: { timezone: true, email: true, coachProfile: { select: { pro: true, status: true } } } }),
    markThreadRead(thread, userId),
  ]);
  const student = thread.role === 'student';
  const ai = !student && coachAiAvailable() && aiCommentAllowed(me?.coachProfile, isAdminEmail(me?.email));
  return (
    <>
      <BodyHeader
        title={student ? t('title') : thread.studentName}
        backHref={student ? `/sessions/${thread.sessionId}` : thread.linkActive ? `/coach/students/${thread.ownerId}/sessions/${thread.sessionId}` : '/coach/students'}
        backLabel={t('back')}
        historyBack
      />
      <div className="mg-body-shell__main mg-thread-page">
        <p className="mg-thread-page__sub">{student ? t('withCoach', { name: thread.coachName }) : t('title')}</p>
        <SessionThreadView thread={thread} locale={locale} tz={me?.timezone ?? 'UTC'} />
        {thread.canWrite ? (
          <ThreadComposer role={thread.role} sessionId={thread.sessionId} otherName={thread.coachName} exercises={thread.exercises.map((x) => ({ id: x.id, name: x.name }))} ai={ai} />
        ) : (
          <p className="mg-thread-page__ended" role="note">
            {t('readOnly')}
          </p>
        )}
      </div>
    </>
  );
}
