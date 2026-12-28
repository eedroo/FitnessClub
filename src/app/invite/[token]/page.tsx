import type { Metadata } from 'next';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { auth } from '@/auth';
import { inspectPublicInvite } from '@/lib/coach/links';
import { AmbientBackground } from '@/components/shell/AmbientBackground';
import { PublicAnalytics } from '@/components/providers/PublicAnalytics';
import { StudentLanding } from '@/components/coach/landing/StudentLanding';
import { CoachInviteLanding } from '@/components/coach/CoachInviteLanding';

const inviteFor = cache(async (raw: string) => (/^[\w-]{10,80}$/.test(raw) ? inspectPublicInvite(raw) : null));

export async function generateMetadata({ params }: { params: { token: string } }): Promise<Metadata> {
  const [t, ts, info] = await Promise.all([getTranslations('coach.invitePage'), getTranslations('coach.studentLanding'), inviteFor(params.token)]);
  if (!info?.coach || info.problem) return { title: t('title'), robots: { index: false } };
  // O título e o texto são os que aparecem ao partilhar o link numa conversa.
  const title = ts('metaTitle', { name: info.coach.name });
  const description = ts('hero.lead');
  return { title, description, robots: { index: false }, openGraph: { title, description } };
}

/**
 * Convite do coach visto sem conta (o middleware traz aqui `/c/<token>` sem sessão e guarda o convite no cookie):
 * a página de apresentação (`StudentLanding`, R67) e a animação primeiro, o registo depois. Com sessão, segue para o convite dentro do app.
 */
export default async function InvitePage({ params }: { params: { token: string } }) {
  const token = params.token.slice(0, 80);
  const session = await auth();
  if (session?.user) redirect(`/c/${token}`);
  const [tc, info] = await Promise.all([getTranslations('common'), inviteFor(token)]);
  if (info?.coach && !info.problem)
    return (
      <>
        <AmbientBackground />
        <CoachInviteLanding coach={info.coach} problem={null}>
          <StudentLanding coach={info.coach} />
        </CoachInviteLanding>
        <PublicAnalytics />
      </>
    );
  return (
    <>
      <AmbientBackground />
      <div className="mg-body-shell" id="main">
        <header className="mg-body-header">
          <h1 className="mg-body-header__title">{tc('appName')}</h1>
        </header>
        <div className="mg-body-shell__main">
          <CoachInviteLanding coach={info?.coach ?? null} problem={info?.problem ?? (info ? null : 'invalid')} />
        </div>
      </div>
      <PublicAnalytics />
    </>
  );
}
