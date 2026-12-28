import type { Metadata } from 'next';
import Image from 'next/image';
import { getLocale, getTranslations } from 'next-intl/server';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import Link from '@/components/ui/Link';
import { AmbientBackground } from '@/components/shell/AmbientBackground';
import { ThemeSync } from '@/components/providers/ThemeSync';
import { GlassCard } from '@/components/ui/GlassCard';
import { CoachApplyCard } from '@/components/coach/CoachApplyCard';
import { CoachLanding } from '@/components/coach/landing/CoachLanding';
import { signupInviteFor } from '@/lib/coach/signup-invite-server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.landing');
  const title = t('metaTitle');
  const description = t('metaText');
  // O link é pessoal: fora dos motores de busca; o título e o texto são os que aparecem ao partilhá-lo numa conversa.
  return { title, description, robots: { index: false, follow: false }, openGraph: { title, description } };
}

/**
 * Convite para se tornar coach (R37), fora do layout do app e aberto sem sessão. Por aceitar: a página de apresentação
 * (`CoachLanding`, R66), que acaba em «Criar conta» ou «Já tenho conta» sem conta (o middleware guarda o convite num
 * cookie e a página inicial volta aqui) e em «Aceitar convite» com conta. A seguir, o pedido de verificação
 * com o documento profissional (o admin aprova na fila).
 */
export default async function CoachJoinPage({ params }: { params: { token: string } }) {
  const session = await auth();
  const uid = session?.user?.id ?? null;
  const token = params.token.slice(0, 80);
  const [t, tc, { view }, locale] = await Promise.all([getTranslations('coach.join.invite'), getTranslations('common'), signupInviteFor(token, uid), getLocale()]);
  const profile =
    view === 'apply' && uid
      ? await db.coachProfile.findUnique({ where: { userId: uid }, select: { status: true, documentId: true, country: true, bio: true, rejectReason: true, seats: true } })
      : null;
  if (view === 'login' || view === 'accept') {
    return (
      <>
        {session?.user && <ThemeSync theme={session.user.theme} />}
        <CoachLanding view={view} token={token} />
      </>
    );
  }
  return (
    <>
      <AmbientBackground />
      {session?.user && <ThemeSync theme={session.user.theme} />}
      <main className="mg-coach-join" id="main">
        <header className="mg-coach-join__brand">
          <Image src="/icons/icon-192.png" width={48} height={48} alt="" priority />
          <span>{tc('appName')}</span>
        </header>
        <GlassCard>
          {view === 'invalid' && (
            <>
              <h1 className="mg-coach-join__title">{t('invalidTitle')}</h1>
              <p className="mg-coach-join__text">{t('invalidText')}</p>
              <Link href={uid ? '/' : '/start'} className="mg-btn mg-btn--ghost">
                {t('openApp')}
              </Link>
            </>
          )}
          {view === 'already_coach' && (
            <>
              <h1 className="mg-coach-join__title">{t('alreadyTitle')}</h1>
              <p className="mg-coach-join__text">{t('alreadyText')}</p>
              <Link href="/settings#coach" className="mg-btn mg-btn--primary">
                {t('openCoach')}
              </Link>
            </>
          )}
          {view === 'apply' && uid && (
            <>
              <h1 className="mg-coach-join__title">{profile?.documentId ? t('sentTitle') : t('applyTitle')}</h1>
              <CoachApplyCard
                userId={uid}
                intro={profile?.documentId ? undefined : t('applyIntro')}
                defaultCountry={locale === 'pt-BR' ? 'BR' : 'PT'}
                initial={{
                  status: profile?.status ?? 'PENDING',
                  hasDocument: !!profile?.documentId,
                  country: profile?.country ?? null,
                  bio: profile?.bio ?? '',
                  rejectReason: profile?.rejectReason ?? null,
                  seats: profile?.seats ?? 0,
                }}
              />
              <Link href="/" className="mg-btn mg-btn--ghost">
                {t('openApp')}
              </Link>
            </>
          )}
        </GlassCard>
      </main>
    </>
  );
}
