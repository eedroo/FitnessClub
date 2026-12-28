'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import Link from '@/components/ui/Link';
import { Button } from '@/components/ui/Button';
import type { ConsentCoach } from './CoachConsent';
import { CoachExplainer } from './CoachExplainer';

const Choose = createContext<(hasAccount: boolean) => void>(() => undefined);

/** «Já tenho conta» / «Não tenho conta» (R35), no fim da página do convite. */
export function InviteChoice() {
  const t = useTranslations('coach.invitePage');
  const choose = useContext(Choose);
  return (
    <div className="mg-clp__actions">
      <Button onClick={() => choose(false)}>{t('noAccount')}</Button>
      <Button variant="ghost" className="mg-clp__login" onClick={() => choose(true)}>
        {t('haveAccount')}
      </Button>
    </div>
  );
}

/**
 * Convite do coach para quem ainda não tem conta (`/invite/<token>`, público): primeiro a página de apresentação
 * (`children`: `StudentLanding`, R67), que acaba na escolha «Já tenho conta» / «Não tenho conta»; depois a animação
 * «o que muda com um coach» (com pausa) e no fim entrar ou criar a conta. O convite fica guardado no cookie; depois do
 * registo, o arranque com coach retoma daqui.
 */
export function CoachInviteLanding({ coach, problem, children }: { coach: ConsentCoach | null; problem: string | null; children?: ReactNode }) {
  const t = useTranslations('coach.invitePage');
  const tc = useTranslations('coach.consent');
  const tn = useTranslations('common');
  const router = useRouter();
  const [step, setStep] = useState<'profile' | 'explainer'>('profile');
  // R35: quem já tem conta e quem não tem escolhe logo aqui; os dois veem a animação e seguem para entrar ou criar.
  const [hasAccount, setHasAccount] = useState(false);
  const choose = (has: boolean) => {
    setHasAccount(has);
    setStep('explainer');
    window.scrollTo(0, 0);
  };

  if (!coach || problem) {
    return (
      <section className="mg-invite">
        <p className="mg-coach-status mg-coach-status--rejected" role="alert">
          {tc(`problems.${problem ?? 'invalid'}`)}
        </p>
        <Link href="/start" className="mg-invite__login">
          {t('discover')}
        </Link>
      </section>
    );
  }

  if (step === 'explainer') {
    return (
      <div className="mg-body-shell" id="main">
        <header className="mg-body-header">
          <h1 className="mg-body-header__title">{tn('appName')}</h1>
        </header>
        <div className="mg-body-shell__main">
          <CoachExplainer
            coach={coach}
            me={{ name: t('you'), avatarUrl: null }}
            follow={false}
            invite
            doneLabel={hasAccount ? t('loginDone') : t('createAccount')}
            onDone={() => router.push(hasAccount ? '/login' : '/register')}
          />
        </div>
      </div>
    );
  }

  return <Choose.Provider value={choose}>{children}</Choose.Provider>;
}
