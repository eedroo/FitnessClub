'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ShieldCheck } from 'lucide-react';
import Link from '@/components/ui/Link';
import { Avatar } from '@/components/social/Avatar';
import { Button } from '@/components/ui/Button';
import type { ConsentCoach } from './CoachConsent';
import { CoachExplainer } from './CoachExplainer';

/**
 * Convite do coach para quem ainda não tem conta (`/invite/<token>`, público): primeiro o coach (foto, selo, bio,
 * galeria) e a escolha «Entrar com minha conta» / «Não tenho conta» (R35), depois a animação «o que muda com um coach» (com pausa) e no fim entrar ou criar a conta. O convite fica
 * guardado no cookie; depois do registo, o arranque com coach retoma daqui.
 */
export function CoachInviteLanding({ coach, problem }: { coach: ConsentCoach | null; problem: string | null }) {
  const t = useTranslations('coach.invitePage');
  const tc = useTranslations('coach.consent');
  const router = useRouter();
  const [step, setStep] = useState<'profile' | 'explainer'>('profile');
  // R35: quem já tem conta e quem não tem escolhe logo aqui; os dois veem a animação e seguem para entrar ou criar.
  const [hasAccount, setHasAccount] = useState(false);
  const choose = (has: boolean) => {
    setHasAccount(has);
    setStep('explainer');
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
      <CoachExplainer
        coach={coach}
        me={{ name: t('you'), avatarUrl: null }}
        follow={false}
        invite
        doneLabel={hasAccount ? t('loginDone') : t('createAccount')}
        onDone={() => router.push(hasAccount ? '/login' : '/register')}
      />
    );
  }

  return (
    <section className="mg-invite">
      <div className="mg-coach-consent__head">
        <Avatar name={coach.name} url={coach.avatarUrl} size={96} />
        <p className="mg-invite__kicker">{t('kicker')}</p>
        <h2 className="mg-coach-consent__name">{coach.name}</h2>
        {coach.verified && (
          <span className="mg-coach-badge">
            <ShieldCheck size={14} aria-hidden="true" /> {tc('verified')}
          </span>
        )}
        {coach.bio && <p className="mg-coach-consent__bio">{coach.bio}</p>}
      </div>
      {!!coach.gallery?.length && (
        <div className="mg-coach-profile__gallery">
          {coach.gallery.map((url) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={url} src={url} alt="" loading="lazy" decoding="async" className="mg-coach-profile__photo" />
          ))}
        </div>
      )}
      <p className="mg-invite__lead">{t('lead', { name: coach.name })}</p>
      <div className="mg-invite__choice">
        <Button block onClick={() => choose(true)}>
          {t('haveAccount')}
        </Button>
        <Button variant="ghost" block onClick={() => choose(false)}>
          {t('noAccount')}
        </Button>
      </div>
      <p className="mg-invite__login">{t('choiceHint')}</p>
    </section>
  );
}
