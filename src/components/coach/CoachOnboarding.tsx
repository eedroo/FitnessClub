'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { CircleCheck } from 'lucide-react';
import { setCoachGoal } from '@/actions/coach';
import type { TrainingProfileData } from '@/lib/fitness/profile';
import type { AnamnesisHealth } from '@/lib/coach/anamnesis';
import { Button } from '@/components/ui/Button';
import { CoachConsent, type ConsentCoach } from './CoachConsent';
import { AnamnesisForm, type AnamnesisOnboarding } from './AnamnesisForm';
import type { AnamnesisBodyInitial } from '@/lib/coach/anamnesis-body';
import { CoachExplainer } from './CoachExplainer';
import { AppInstallGuide } from './AppInstallGuide';
import { NotificationsNudge } from '@/components/notifications/NotificationsNudge';

export type CoachStartStep = 'consent' | 'choice' | 'install' | 'notify' | 'anamnesis' | 'message' | 'explainer';

const clearInviteCookie = () => {
  document.cookie = 'fc_coach_invite=; Max-Age=0; path=/';
};

/**
 * Arranque com coach. Conta nova (veio pelo convite público, onde já viu o coach e a animação): vincular → instalar o
 * app → ativar as notificações → anamnese (que faz de boas-vindas, já dentro do app) → «o coach vai analisar» → app (com o tour). Conta que já
 * usa o app: escolha (acompanhar o que já faz ou programa novo) → anamnese → animação → Eu (sem tour). Retoma no passo
 * certo (o servidor calcula `start`; o passo de instalar salta sozinho quando já está aberto como app).
 */
export function CoachOnboarding({
  mode,
  start,
  consent,
  coach,
  me,
  wantsProgram: initialWants,
  anamnesis,
}: {
  mode: 'new' | 'existing';
  start: CoachStartStep;
  consent: { token: string; coach: ConsentCoach; healthConsent: boolean; currentCoach: string | null; problem: string | null } | null;
  coach: { name: string; avatarUrl: string | null };
  me: { name: string; avatarUrl: string | null };
  wantsProgram: boolean | null;
  anamnesis: { initialProfile: TrainingProfileData; initialHealth: AnamnesisHealth; weightAllowed: boolean; initialBody?: AnamnesisBodyInitial; onboarding?: AnamnesisOnboarding };
}) {
  const t = useTranslations('coach.start');
  const te = useTranslations();
  const router = useRouter();
  const [step, setStep] = useState<CoachStartStep>(start);
  const [wants, setWants] = useState(initialWants);
  const [error, setError] = useState<string | null>(null);
  const [pending, run] = useTransition();

  // Cada passo começa no topo (o anterior pode ter ficado a meio da página).
  // Com chaves: nos Chromium recentes `scrollTo` devolve uma Promise, que o React não aceita como limpeza.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  const choose = (v: boolean) =>
    run(async () => {
      setError(null);
      const res = await setCoachGoal(v);
      if (!res.ok) return setError(te(res.error));
      setWants(v);
      setStep('anamnesis');
    });

  const finish = () => {
    clearInviteCookie();
    router.push(mode === 'new' ? '/' : '/corpo');
    router.refresh();
  };

  return (
    <div className="mg-coach-start">
      {step === 'consent' && consent && (
        <CoachConsent
          {...consent}
          compact={mode === 'new'}
          onAccepted={() =>
            mode === 'existing'
              ? setStep('choice')
              : // Conta nova: veio pelo coach para ter um programa.
                run(async () => {
                  await setCoachGoal(true);
                  setWants(true);
                  setStep('install');
                })
          }
          onDecline={() => {
            clearInviteCookie();
            router.push(mode === 'new' ? '/welcome' : '/');
            router.refresh();
          }}
        />
      )}

      {step === 'choice' && (
        <section className="mg-body-welcome__step" aria-live="polite">
          <h2 className="mg-body-welcome__title">{t('choiceTitle', { name: coach.name })}</h2>
          <p className="mg-body-welcome__text">{t('choiceText')}</p>
          <div className="mg-coach-start__choices" role="radiogroup" aria-label={t('choiceTitle', { name: coach.name })}>
            {([false, true] as const).map((v) => (
              <button
                key={String(v)}
                type="button"
                role="radio"
                aria-checked={wants === v}
                disabled={pending}
                className={wants === v ? 'mg-body-welcome__option mg-body-welcome__option--active' : 'mg-body-welcome__option'}
                onClick={() => choose(v)}
              >
                <strong>{t(v ? 'choiceProgram' : 'choiceFollow')}</strong>
                <span>{t(v ? 'choiceProgramText' : 'choiceFollowText', { name: coach.name })}</span>
              </button>
            ))}
          </div>
          {error && (
            <p className="mg-form__status mg-form__status--error" role="alert">
              {error}
            </p>
          )}
        </section>
      )}

      {step === 'install' && <AppInstallGuide coachName={coach.name} onDone={() => setStep('notify')} />}

      {step === 'notify' && <NotificationsNudge coachName={coach.name} step={{ onDone: () => setStep('anamnesis') }} />}

      {step === 'anamnesis' && (
        <AnamnesisForm coachName={coach.name} {...anamnesis} onSaved={() => setStep(wants === false ? 'explainer' : 'message')} />
      )}

      {step === 'message' && (
        <section className="mg-coach-start__message" aria-live="polite">
          <CircleCheck size={48} strokeWidth={1.75} aria-hidden="true" />
          <h2 className="mg-body-welcome__title">{t('sentTitle', { name: coach.name })}</h2>
          <p className="mg-body-welcome__text">{t('sentText', { name: coach.name })}</p>
          <p className="mg-coach-hint">{t('sentChat', { name: coach.name })}</p>
          <Button block onClick={() => (mode === 'new' ? finish() : setStep('explainer'))}>
            {t('continue')}
          </Button>
        </section>
      )}

      {step === 'explainer' && <CoachExplainer coach={coach} me={me} follow={wants === false} onDone={finish} />}
    </div>
  );
}
