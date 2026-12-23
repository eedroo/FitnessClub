import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { GlassCard } from '@/components/ui/GlassCard';
import { ForgotPasswordForm } from '@/components/account/ForgotPasswordForm';
import { resetByEmail } from '@/lib/account/reset-mode';

// O modo (email ou pedido ao admin) é escolhido no admin: lê-se a cada pedido.
export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('account.forgot');
  return { title: t('title') };
}

export default async function ForgotPasswordPage() {
  const t = await getTranslations('account.forgot');
  return (
    <GlassCard className="mg-auth__card" variant="accent" title={t('title')}>
      {/* Modo manual: o pedido vai para o admin (R44/R45). */}
      <ForgotPasswordForm manual={!(await resetByEmail())} />
    </GlassCard>
  );
}
