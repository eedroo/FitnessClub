import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { auth } from '@/auth';
import { INVITE_COOKIE } from '@/auth.config';
import { db } from '@/lib/db';
import { inspectInvite } from '@/lib/coach/links';
import { getFitnessPrefs, getTrainingProfile } from '@/lib/fitness/queries';
import { toProfileData } from '@/lib/fitness/profile';
import { anamnesisBodyInitial } from '@/lib/coach/anamnesis-body-server';
import { freeHandle, getMyProfile } from '@/lib/social/server';
import { AmbientBackground } from '@/components/shell/AmbientBackground';
import { ThemeSync } from '@/components/providers/ThemeSync';
import { CoachOnboarding, type CoachStartStep } from '@/components/coach/CoachOnboarding';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.start');
  return { title: t('title') };
}

/**
 * Arranque com coach (fora do layout do app, como as boas-vindas): o middleware traz aqui quem chega por um convite
 * sem ter concluído as boas-vindas; quem já usa o app chega depois de aceitar o convite. Calcula o passo onde retomar.
 */
export default async function CoachStartPage() {
  const session = await auth();
  if (!session?.user) redirect('/login');
  const uid = session.user.id;
  const onboarded = !!session.user.onboarded;
  const link = await db.coachLink.findFirst({
    where: { studentId: uid, status: 'ACTIVE', consentAt: { not: null } },
    select: { id: true, coachId: true, wantsProgram: true },
  });
  const token = cookies().get(INVITE_COOKIE)?.value;
  const info = !link && token && /^[\w-]{10,80}$/.test(token) ? await inspectInvite(token, uid) : null;
  if (!link && !info?.invite) redirect(onboarded ? '/' : '/welcome');

  const coachId = link?.coachId ?? info!.invite!.coachId;
  const [tc, coachUser, meUser, profile, health, prefs, existing] = await Promise.all([
    getTranslations('common'),
    db.user.findUnique({
      where: { id: coachId },
      select: { name: true, socialProfile: { select: { displayName: true, avatarUrl: true } }, coachProfile: { select: { status: true, bio: true, gallery: true } } },
    }),
    db.user.findUnique({ where: { id: uid }, select: { name: true, wellbeingConsentAt: true, socialProfile: { select: { displayName: true, avatarUrl: true } } } }),
    getTrainingProfile(uid),
    db.coachAnamnesis.findUnique({ where: { userId: uid } }),
    getFitnessPrefs(uid),
    getMyProfile(uid),
  ]);
  const coachName = coachUser?.socialProfile?.displayName || coachUser?.name || '—';
  const mode = onboarded ? 'existing' : 'new';
  // Onde retomar: sem vínculo → convite; quem já usa o app e ainda não disse o que quer → escolha; anamnese por
  // responder → (conta nova: instalar o app, que salta sozinho já dentro do app) anamnese; senão, a animação.
  const start: CoachStartStep = !link
    ? 'consent'
    : mode === 'existing' && link.wantsProgram === null
      ? 'choice'
      : !health?.completedAt
        ? mode === 'new'
          ? 'install'
          : 'anamnesis'
        : 'explainer';
  const current = info?.current;
  const name = (u: { name: string | null; socialProfile: { displayName: string } | null } | null | undefined) => u?.socialProfile?.displayName || u?.name || '—';
  return (
    <>
      <AmbientBackground />
      <ThemeSync theme={session.user.theme} />
      <div className="mg-body-shell" id="main">
        <header className="mg-body-header">
          <h1 className="mg-body-header__title">{tc('appName')}</h1>
        </header>
        <div className="mg-body-shell__main">
          <CoachOnboarding
            mode={mode}
            start={start}
            consent={
              info?.invite && coachUser
                ? {
                    token: token!,
                    coach: { name: coachName, avatarUrl: coachUser.socialProfile?.avatarUrl ?? null, verified: coachUser.coachProfile?.status === 'VERIFIED', bio: coachUser.coachProfile?.bio ?? null, gallery: coachUser.coachProfile?.gallery ?? [] },
                    healthConsent: !!meUser?.wellbeingConsentAt,
                    currentCoach: current ? name(current.coach) : null,
                    problem: info.problem,
                  }
                : null
            }
            coach={{ name: coachName, avatarUrl: coachUser?.socialProfile?.avatarUrl ?? null }}
            me={{ name: meUser?.socialProfile?.displayName || meUser?.name || '—', avatarUrl: meUser?.socialProfile?.avatarUrl ?? null }}
            wantsProgram={link?.wantsProgram ?? null}
            anamnesis={{
              initialProfile: toProfileData(profile),
              initialHealth: {
                injuries: health?.injuries ?? null,
                limitations: health?.limitations ?? null,
                conditions: health?.conditions ?? null,
                clearance: health?.clearance ?? null,
                notes: health?.notes ?? null,
              },
              weightAllowed: !!meUser?.wellbeingConsentAt,
              initialBody: await anamnesisBodyInitial(uid, await getLocale()),
              onboarding:
                mode === 'new'
                  ? {
                      initialPublic: existing ? { handle: existing.handle, displayName: existing.displayName } : { handle: await freeHandle(meUser?.name ?? ''), displayName: (meUser?.name ?? '').slice(0, 40) },
                      initialRest: prefs.defaultRestSec,
                    }
                  : undefined,
            }}
          />
        </div>
      </div>
    </>
  );
}
