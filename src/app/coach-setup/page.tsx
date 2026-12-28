import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { freeHandle, getMyProfile } from '@/lib/social/server';
import { AmbientBackground } from '@/components/shell/AmbientBackground';
import { ThemeSync } from '@/components/providers/ThemeSync';
import { CoachSetup } from '@/components/coach/CoachSetup';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.setup');
  return { title: t('title') };
}

/**
 * Arranque do coach (R67), logo a seguir a criar conta (ou entrar) pelo link do convite, fora do layout do app como as
 * boas-vindas: perfil de coach e documento profissional. Substitui as boas-vindas de quem vem treinar.
 */
export default async function CoachSetupPage() {
  const session = await auth();
  if (!session?.user) redirect('/login');
  const uid = session.user.id;
  const [tc, locale, profile, user, existing] = await Promise.all([
    getTranslations('common'),
    getLocale(),
    db.coachProfile.findUnique({ where: { userId: uid }, select: { status: true, documentId: true, country: true, bio: true } }),
    db.user.findUnique({ where: { id: uid }, select: { name: true, onboardedAt: true } }),
    getMyProfile(uid),
  ]);
  if (!profile) redirect('/');
  const sent = !!profile.documentId || profile.status === 'VERIFIED';
  if (sent && user?.onboardedAt) redirect('/');
  const name = (user?.name ?? '').slice(0, 40);
  return (
    <>
      <AmbientBackground />
      <ThemeSync theme={session.user.theme} />
      <div className="mg-body-shell" id="main">
        <header className="mg-body-header">
          <h1 className="mg-body-header__title">{tc('appName')}</h1>
        </header>
        <div className="mg-body-shell__main">
          <CoachSetup
            userId={uid}
            start={sent ? 'done' : 'profile'}
            initialPublic={{ handle: existing?.handle ?? (await freeHandle(name)), displayName: existing?.displayName ?? name, bio: existing?.bio ?? null, avatarUrl: existing?.avatarUrl ?? null }}
            apply={{ status: 'PENDING', hasDocument: false, country: profile.country, bio: profile.bio ?? '', rejectReason: null, seats: 0 }}
            defaultCountry={locale === 'pt-BR' ? 'BR' : 'PT'}
          />
        </div>
      </div>
    </>
  );
}
