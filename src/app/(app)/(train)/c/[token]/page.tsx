import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { inspectInvite } from '@/lib/coach/links';
import { BodyHeader } from '@/components/body/BodyHeader';
import { CoachConsent } from '@/components/coach/CoachConsent';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.consent');
  return { title: t('title') };
}

/** Convite do coach: ecrã de consentimento («Aceitar e ligar» / «Agora não»). */
export default async function CoachInvitePage({ params }: { params: { token: string } }) {
  const { userId } = await bodyPage();
  const token = params.token.slice(0, 80);
  const [t, tn, info, me] = await Promise.all([
    getTranslations('coach.consent'),
    getTranslations('fitness.nav'),
    inspectInvite(token, userId),
    db.user.findUnique({ where: { id: userId }, select: { wellbeingConsentAt: true } }),
  ]);
  // Já ligado a este coach (ex.: voltou ao link a meio do arranque): retoma o arranque com coach.
  if (info.problem === 'same_coach') redirect('/coach-start');
  const c = info.invite?.coach;
  const name = (u: { name: string | null; socialProfile: { displayName: string } | null } | undefined) => u?.socialProfile?.displayName || u?.name || '—';
  return (
    <>
      <BodyHeader title={t('title')} backHref="/" backLabel={tn('workouts')} />
      <div className="mg-body-shell__main">
        {info.invite && c ? (
          <CoachConsent
            token={token}
            coach={{ name: name(c), avatarUrl: c.socialProfile?.avatarUrl ?? null, verified: c.coachProfile?.status === 'VERIFIED', bio: c.coachProfile?.bio ?? null, gallery: c.coachProfile?.gallery ?? [] }}
            healthConsent={!!me?.wellbeingConsentAt}
            currentCoach={info.current ? name(info.current.coach) : null}
            problem={info.problem}
          />
        ) : (
          <p className="mg-coach-status mg-coach-status--rejected">{t('problems.invalid')}</p>
        )}
      </div>
    </>
  );
}
