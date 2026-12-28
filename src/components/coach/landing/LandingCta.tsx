import { getTranslations } from 'next-intl/server';
import Link from '@/components/ui/Link';
import { CoachJoinAccept } from '@/components/coach/CoachJoinAccept';

/** A ação da página do convite: sem sessão, criar conta ou entrar, que já aceitam o convite (R67); com sessão, aceitar. */
export async function LandingCta({ view, token }: { view: 'login' | 'accept'; token: string }) {
  if (view === 'accept') return <CoachJoinAccept token={token} />;
  const t = await getTranslations('coach.join.invite');
  return (
    <div className="mg-clp__actions">
      <Link href="/register?coach=1" className="mg-btn mg-btn--primary">
        {t('register')}
      </Link>
      <Link href="/login?coach=1" className="mg-btn mg-btn--ghost mg-clp__login">
        {t('login')}
      </Link>
    </div>
  );
}
