import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import { COACH_JOIN_COOKIE, INVITE_COOKIE } from '@/auth.config';
import { signupInviteFor } from '@/lib/coach/signup-invite-server';
import { inspectPublicInvite } from '@/lib/coach/links';
import { Avatar } from '@/components/social/Avatar';
import { GlassCard } from '@/components/ui/GlassCard';
import { RegisterForm } from '@/components/forms/RegisterForm';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth.register');
  return { title: t('submit') };
}

export default async function RegisterPage({ searchParams }: { searchParams: { coach?: string } }) {
  const t = await getTranslations('auth.register');
  // Veio de um convite de coach: lembra com quem vai treinar (sem repetir o convite).
  const token = cookies().get(INVITE_COOKIE)?.value;
  const invite = token && /^[\w-]{10,80}$/.test(token) ? await inspectPublicInvite(token) : null;
  const coach = invite && !invite.problem ? invite.coach : null;
  // R67: veio da página do convite para coach (`?coach=1`): esta conta fica logo com o convite aceite.
  const join = searchParams.coach === '1' ? cookies().get(COACH_JOIN_COOKIE)?.value : undefined;
  const signup = join ? await signupInviteFor(join, null) : null;
  const coachInvite = signup?.view === 'login';
  return (
    <GlassCard className="mg-auth__card" variant="accent" title={coachInvite ? t('coachTitle') : t('title')}>
      {coachInvite ? (
        <p>{t('coachText')}</p>
      ) : coach ? (
        <div className="mg-invite-banner">
          <Avatar name={coach.name} url={coach.avatarUrl} size={40} />
          <p>{t('withCoach', { name: coach.name })}</p>
        </div>
      ) : (
        <p>{t('subtitle')}</p>
      )}
      <RegisterForm coachInvite={coachInvite} name={coachInvite ? (signup?.inviteeName ?? undefined) : undefined} />
    </GlassCard>
  );
}
