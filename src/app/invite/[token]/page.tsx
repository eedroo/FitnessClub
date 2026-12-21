import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { auth } from '@/auth';
import { inspectPublicInvite } from '@/lib/coach/links';
import { AmbientBackground } from '@/components/shell/AmbientBackground';
import { PublicAnalytics } from '@/components/providers/PublicAnalytics';
import { CoachInviteLanding } from '@/components/coach/CoachInviteLanding';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.invitePage');
  return { title: t('title'), robots: { index: false } };
}

/**
 * Convite do coach visto sem conta (o middleware traz aqui `/c/<token>` sem sessão e guarda o convite no cookie):
 * o coach e a animação primeiro, o registo depois. Com sessão, segue para o convite dentro do app.
 */
export default async function InvitePage({ params }: { params: { token: string } }) {
  const token = params.token.slice(0, 80);
  const session = await auth();
  if (session?.user) redirect(`/c/${token}`);
  const [tc, info] = await Promise.all([getTranslations('common'), /^[\w-]{10,80}$/.test(token) ? inspectPublicInvite(token) : null]);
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
