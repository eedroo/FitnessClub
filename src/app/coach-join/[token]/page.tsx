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
import { CoachJoinAccept } from '@/components/coach/CoachJoinAccept';
import { signupInviteFor } from '@/lib/coach/signup-invite-server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.join.invite');
  return { title: t('title') };
}

/**
 * Convite para se tornar coach (R37), fora do layout do app e aberto sem sessão: explica os passos; sem conta, «Criar
 * conta» ou «Já tenho conta» (o middleware guarda o convite num cookie e a página inicial volta aqui); com conta,
 * «Aceitar convite» e, a seguir, o pedido de verificação com o documento profissional (o admin aprova na fila).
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
  const steps = (
    <ol className="mg-coach-join__steps">
      <li>{t('step1')}</li>
      <li>{t('step2')}</li>
      <li>{t('step3')}</li>
    </ol>
  );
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
          {(view === 'login' || view === 'accept') && (
            <>
              <h1 className="mg-coach-join__title">{t('title')}</h1>
              <p className="mg-coach-join__text">{t('text')}</p>
              {steps}
              {view === 'login' ? (
                <div className="mg-coach-join__actions">
                  <Link href="/register" className="mg-btn mg-btn--primary">
                    {t('register')}
                  </Link>
                  <Link href="/login" className="mg-btn mg-btn--ghost">
                    {t('login')}
                  </Link>
                </div>
              ) : (
                <CoachJoinAccept token={token} />
              )}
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
