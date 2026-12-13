'use client';

import { useEffect, useState, useTransition } from 'react';
import Link from '@/components/ui/Link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Check, ShieldCheck, X } from 'lucide-react';
import { acceptCoachInvite } from '@/actions/coach';
import { Avatar } from '@/components/social/Avatar';
import { Button } from '@/components/ui/Button';

export interface ConsentCoach {
  name: string;
  avatarUrl: string | null;
  verified: boolean;
  bio: string | null;
  gallery?: string[];
}

/**
 * Ecrã de consentimento do convite: foto, nome e selo do coach; o que ele passa a ver (o peso só com o consentimento
 * de dados de saúde); aviso se já houver coach. «Aceitar e ligar» regista a data e a versão do consentimento.
 */
export function CoachConsent({
  token,
  coach,
  healthConsent,
  currentCoach,
  problem,
  onAccepted,
  onDecline,
}: {
  token: string;
  coach: ConsentCoach;
  healthConsent: boolean;
  currentCoach: string | null;
  problem: string | null;
  /** Arranque com coach (`/coach-start`): segue para o passo seguinte; o cookie do convite só se apaga no fim. */
  onAccepted?: () => void;
  onDecline?: () => void;
}) {
  const t = useTranslations('coach.consent');
  const te = useTranslations();
  const router = useRouter();
  const [error, setError] = useState<string | null>(problem ? t(`problems.${problem}`) : null);
  const [pending, start] = useTransition();

  useEffect(() => {
    // O convite já foi aberto: o cookie de «convite à espera» deixa de ser preciso (no arranque com coach, só no fim).
    if (!onAccepted) document.cookie = 'fc_coach_invite=; Max-Age=0; path=/';
  }, [onAccepted]);

  const sees = ['workouts', 'sessions', 'programs', 'anamnesis'] as const;
  return (
    <div className="mg-coach-consent">
      <div className="mg-coach-consent__head">
        <Avatar name={coach.name} url={coach.avatarUrl} size={88} />
        <h2 className="mg-coach-consent__name">{coach.name}</h2>
        {coach.verified && (
          <span className="mg-coach-badge">
            <ShieldCheck size={14} aria-hidden="true" /> {t('verified')}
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
      <p className="mg-coach-consent__lead">{t('lead', { name: coach.name })}</p>
      <h3 className="mg-body-section-title">{t('seesTitle')}</h3>
      <ul className="mg-coach-consent__list">
        {sees.map((k) => (
          <li key={k}>
            <Check size={16} aria-hidden="true" /> {t(`sees.${k}`)}
          </li>
        ))}
        <li className={healthConsent ? undefined : 'mg-coach-consent__no'}>
          {healthConsent ? <Check size={16} aria-hidden="true" /> : <X size={16} aria-hidden="true" />}{' '}
          {healthConsent ? t('sees.weight') : t('sees.noWeight')}
        </li>
      </ul>
      <p className="mg-coach-hint">
        <Link href="/terms" target="_blank">
          {t('termsLink')}
        </Link>
      </p>
      {currentCoach && !problem && (
        <p className="mg-coach-status mg-coach-status--pending" role="note">
          {t('hasCoach', { name: currentCoach })}
        </p>
      )}
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
      <div className="mg-coach-consent__actions">
        <Button
          block
          loading={pending}
          disabled={!!problem}
          onClick={() =>
            start(async () => {
              const res = await acceptCoachInvite(token);
              if (!res.ok) return setError(te(res.error));
              if (onAccepted) return onAccepted();
              // Quem já usa o app escolhe o que quer do coach e responde à anamnese no arranque com coach.
              router.push('/coach-start');
              router.refresh();
            })
          }
        >
          {t('accept')}
        </Button>
        <Button block variant="ghost" onClick={() => (onDecline ? onDecline() : router.push('/'))}>
          {t('decline')}
        </Button>
      </div>
    </div>
  );
}
