import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import { INVITE_COOKIE } from '@/auth.config';
import { inspectPublicInvite } from '@/lib/coach/links';
import { Avatar } from '@/components/social/Avatar';
import { GlassCard } from '@/components/ui/GlassCard';
import { LoginForm } from '@/components/forms/LoginForm';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth.login');
  return { title: t('submit') };
}

export default async function LoginPage() {
  const t = await getTranslations('auth.login');
  // R35: veio de um convite de coach: lembra que, ao entrar, o convite continua (com a conta que já tem).
  const token = cookies().get(INVITE_COOKIE)?.value;
  const invite = token && /^[\w-]{10,80}$/.test(token) ? await inspectPublicInvite(token) : null;
  const coach = invite && !invite.problem ? invite.coach : null;
  return (
    <GlassCard className="mg-auth__card" variant="accent" title={t('title')}>
      {coach ? (
        <div className="mg-invite-banner">
          <Avatar name={coach.name} url={coach.avatarUrl} size={40} />
          <p>{t('withCoach', { name: coach.name })}</p>
        </div>
      ) : (
        <p>{t('subtitle')}</p>
      )}
      <LoginForm />
    </GlassCard>
  );
}
