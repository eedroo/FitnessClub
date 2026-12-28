'use client';

import { useState, useTransition } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { completeCoachSetup } from '@/actions/coach-signup';
import { saveSocialProfile } from '@/actions/social';
import { AvatarPicker } from '@/components/social/AvatarPicker';
import { Button } from '@/components/ui/Button';
import { TextInput } from '@/components/ui/TextInput';
import { CoachApplyCard, type CoachApplyState } from './CoachApplyCard';

const STEPS = ['profile', 'document', 'done'] as const;
type Step = (typeof STEPS)[number];

/** Arranque do coach (R67): o perfil que os alunos veem, o documento profissional (dá para enviar depois) e entrar no modo coach. */
export function CoachSetup({
  userId,
  start: first,
  initialPublic,
  apply,
  defaultCountry,
}: {
  userId: string;
  start: Step;
  initialPublic: { handle: string; displayName: string; bio: string | null; avatarUrl: string | null };
  apply: CoachApplyState;
  defaultCountry: 'PT' | 'BR';
}) {
  const t = useTranslations('coach.setup');
  const te = useTranslations();
  const router = useRouter();
  const { update } = useSession();
  const [step, setStep] = useState<Step>(first);
  const [pub, setPub] = useState({ handle: initialPublic.handle, displayName: initialPublic.displayName });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const go = (s: Step) => {
    setError(null);
    setStep(s);
    window.scrollTo(0, 0);
  };

  const saveProfile = () =>
    start(async () => {
      const res = await saveSocialProfile({ ...pub, bio: initialPublic.bio });
      if (!res.ok) return setError(te(res.error));
      go('document');
    });
  const finish = () =>
    start(async () => {
      const res = await completeCoachSetup();
      if (!res.ok) return setError(te(res.error));
      // O token passa a `onboarded`: o middleware deixa de trazer aqui e a página inicial abre o modo coach.
      await update({});
      router.push('/');
      router.refresh();
    });

  return (
    <div className="mg-body-welcome">
      <div className="mg-body-welcome__progress" aria-hidden="true">
        {STEPS.map((s, i) => (
          <span key={s} className={i <= STEPS.indexOf(step) ? 'mg-body-welcome__dot mg-body-welcome__dot--done' : 'mg-body-welcome__dot'} />
        ))}
      </div>
      <section key={step} className="mg-body-welcome__step" aria-live="polite">
        <h2 className="mg-body-welcome__title">{t(`${step}Title`)}</h2>
        <p className="mg-body-welcome__text">{t(`${step}Text`)}</p>
        {step === 'profile' && (
          <>
            <AvatarPicker userId={userId} name={pub.displayName} url={initialPublic.avatarUrl} />
            <label className="mg-activity-form__field">
              {t('name')}
              <TextInput value={pub.displayName} maxLength={40} onChange={(e) => setPub({ ...pub, displayName: e.target.value })} />
            </label>
            <label className="mg-activity-form__field">
              {t('handle')}
              <TextInput value={pub.handle} maxLength={21} autoCapitalize="none" spellCheck={false} onChange={(e) => setPub({ ...pub, handle: e.target.value })} />
            </label>
          </>
        )}
        {step === 'document' && <CoachApplyCard userId={userId} initial={apply} defaultCountry={defaultCountry} intro={t('documentIntro')} onSent={() => go('done')} />}
      </section>
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
      <div className="mg-body-welcome__actions">
        {step === 'profile' && (
          <Button block loading={pending} disabled={!pub.displayName.trim() || !pub.handle.trim()} onClick={saveProfile}>
            {t('next')}
          </Button>
        )}
        {step === 'document' && (
          <>
            <Button variant="subtle" disabled={pending} onClick={() => go('profile')}>
              {te('common.back')}
            </Button>
            <Button variant="ghost" loading={pending} onClick={finish}>
              {t('later')}
            </Button>
          </>
        )}
        {step === 'done' && (
          <Button block loading={pending} onClick={finish}>
            {t('enter')}
          </Button>
        )}
      </div>
    </div>
  );
}
