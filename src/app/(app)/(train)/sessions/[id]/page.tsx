import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { bodyPage } from '@/lib/fitness/page';
import { getSessionSummary } from '@/lib/fitness/queries';
import { BodyHeader } from '@/components/body/BodyHeader';
import { SessionSummary } from '@/components/body/SessionSummary';
import { sessionRewards } from '@/lib/gamification/server';
import { SessionRewards } from '@/components/gamification/SessionRewards';
import { db } from '@/lib/db';
import { formatGramsAsKg } from '@/lib/weight';
import { intlLocale } from '@/i18n/locales';
import { QuickShare } from '@/components/social/QuickShare';
import { CoachComments } from '@/components/coach/CoachComments';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('fitness.summary');
  return { title: t('title') };
}

/** Resumo de uma sessão; `?done=1` ao terminar (entrada animada). */
export default async function SessionSummaryRoute({ params, searchParams }: { params: { id: string }; searchParams: { done?: string } }) {
  const { userId, locale } = await bodyPage();
  const [t, summary, rewards, shared, me] = await Promise.all([
    getTranslations('fitness'),
    getSessionSummary(userId, params.id, locale),
    sessionRewards(userId, params.id),
    db.post.count({ where: { authorId: userId, sessionId: params.id } }),
    db.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
  ]);
  if (!summary) notFound();
  // R53: a maior carga com recorde de peso, numa linha do cartão do XP.
  const top = summary.byExercise
    .flatMap((g) => g.sets.filter((s) => s.prKinds.includes('weight') && s.weightGrams != null).map((s) => ({ name: g.exercise.name, g: s.weightGrams! })))
    .sort((a, b) => b.g - a.g)[0];
  const record = top ? t('timeline.record', { name: top.name, kg: formatGramsAsKg(top.g, intlLocale(locale)) }) : null;
  return (
    <>
      <BodyHeader title={summary.name ?? t('sessions.free')} backHref="/sessions" backLabel={t('nav.sessions')} />
      <div className="mg-body-shell__main">
        {rewards && <SessionRewards {...rewards} record={record} />}
        <SessionSummary athlete summary={summary} fresh={searchParams.done === '1'} share={<QuickShare sessionId={summary.id} shared={shared > 0} />} />
        <CoachComments sessionId={summary.id} viewer="student" tz={me?.timezone ?? 'UTC'} markSeen />
      </div>
    </>
  );
}
