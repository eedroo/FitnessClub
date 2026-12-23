'use client';

import { Fragment, useState, useTransition } from 'react';
import { goBack } from '@/lib/go-back';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useTranslations } from 'next-intl';
import { CircleCheck } from 'lucide-react';
import { saveTrainingProfile } from '@/actions/profile';
import { saveAnamnesis, saveAnamnesisBody } from '@/actions/coach';
import { completeFitnessOnboarding } from '@/actions/fitness';
import { saveSocialProfile } from '@/actions/social';
import { TextInput } from '@/components/ui/TextInput';
import type { TrainingProfileData } from '@/lib/fitness/profile';
import type { AnamnesisHealth } from '@/lib/coach/anamnesis';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ProfileStep, type ProfileStepId } from '@/components/profile/ProfileStep';
import { EMPTY_BODY, toBodyInput, type AnamnesisBodyInitial } from '@/lib/coach/anamnesis-body';
import { AnamnesisBody } from './AnamnesisBody';

const STEPS: ProfileStepId[] = ['goals', 'level', 'weight', 'equipment', 'focus', 'days', 'wishes'];
const HEALTH = ['injuries', 'limitations', 'conditions'] as const;
const RESTS = [60, 90, 120, 180];

/** Conta nova a chegar pelo coach: a anamnese faz também de boas-vindas (nome público e descanso entre séries). */
export interface AnamnesisOnboarding {
  initialPublic: { handle: string; displayName: string };
  initialRest: number;
}

/**
 * Anamnese para o coach: o perfil de treino (as mesmas perguntas das boas-vindas) e a secção de saúde, marcada como
 * privada (só o coach vê; nunca vai para a IA). Grava as duas partes e avisa o coach.
 */
export function AnamnesisForm({
  coachName,
  initialProfile,
  initialHealth,
  weightAllowed,
  initialBody,
  onboarding,
  onSaved,
}: {
  coachName: string;
  initialProfile: TrainingProfileData;
  initialHealth: AnamnesisHealth;
  weightAllowed: boolean;
  /** Altura, idade, meta de peso e fotos do antes (só com o consentimento de dados de saúde). */
  initialBody?: AnamnesisBodyInitial;
  onboarding?: AnamnesisOnboarding;
  /** No arranque com coach: segue para o passo seguinte em vez de voltar ao Eu. */
  onSaved?: () => void;
}) {
  const t = useTranslations();
  const ta = useTranslations('coach.anamnesis');
  const router = useRouter();
  const [profile, setProfile] = useState(initialProfile);
  const [health, setHealth] = useState(initialHealth);
  const [weightKg, setWeightKg] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const { data: session, update } = useSession();
  const [allowed, setAllowed] = useState(weightAllowed);
  const [body, setBody] = useState(initialBody?.value ?? EMPTY_BODY);
  const tw = useTranslations('fitness.welcome');
  const [pub, setPub] = useState(onboarding?.initialPublic ?? { handle: '', displayName: '' });
  const [rest, setRest] = useState(onboarding?.initialRest ?? 90);
  const [pending, start] = useTransition();

  const save = () =>
    start(async () => {
      setError(null);
      if (onboarding) {
        const s = await saveSocialProfile({ handle: pub.handle, displayName: pub.displayName, bio: null });
        if (!s.ok) return setError(t(s.error));
      }
      const p = await saveTrainingProfile({ ...profile, weightKg });
      if (!p.ok) return setError(t(p.error));
      if (allowed) {
        // Depois do peso: a meta parte do último peso registado.
        const b = await saveAnamnesisBody(toBodyInput(body));
        if (!b.ok) return setError(t(b.error));
      }
      const h = await saveAnamnesis(health);
      if (!h.ok) return setError(t(h.error));
      if (onboarding) {
        // Fecha as boas-vindas do app (sem modelo: o programa vem do coach) e o token passa a `onboarded`.
        const o = await completeFitnessOnboarding({ defaultRestSec: rest, restAlert: true, templateId: null, weighInFrequency: 'OFF' });
        if (!o.ok) return setError(t(o.error));
        await update({});
      }
      if (onSaved) return onSaved();
      setSaved(true);
      setTimeout(() => {
        goBack(router);
      }, 1400);
    });

  return (
    <div className="mg-profile-form">
      <p className="mg-body-welcome__text">{ta('intro', { name: coachName })}</p>
      {onboarding && (
        <div className="mg-card mg-profile-form__card">
          <section className="mg-body-welcome__step">
            <h2 className="mg-body-welcome__title">{tw('profileTitle')}</h2>
            <p className="mg-body-welcome__text">{tw('profileText')}</p>
            <label className="mg-activity-form__field">
              {tw('profileHandle')}
              <TextInput value={pub.handle} maxLength={21} autoCapitalize="none" spellCheck={false} onChange={(e) => setPub({ ...pub, handle: e.target.value })} />
            </label>
            <label className="mg-activity-form__field">
              {tw('profileName')}
              <TextInput value={pub.displayName} maxLength={40} onChange={(e) => setPub({ ...pub, displayName: e.target.value })} />
            </label>
          </section>
        </div>
      )}
      {STEPS.map((id) => (
        <Fragment key={id}>
          <div className="mg-card mg-profile-form__card">
            <ProfileStep id={id} value={profile} onChange={setProfile} weightKg={weightKg} onWeightKg={setWeightKg} weightAllowed={allowed} />
          </div>
          {id === 'weight' && session?.user?.id && (
            <div className="mg-card mg-profile-form__card">
              <AnamnesisBody
                value={body}
                onChange={setBody}
                allowed={allowed}
                onAllowed={() => setAllowed(true)}
                userId={session.user.id}
                photos={initialBody?.photos ?? { front: null, side: null }}
              />
            </div>
          )}
        </Fragment>
      ))}
      {onboarding && (
        <div className="mg-card mg-profile-form__card">
          <section className="mg-body-welcome__step">
            <h2 className="mg-body-welcome__title">{tw('restTitle')}</h2>
            <div className="mg-body-welcome__options" role="radiogroup" aria-label={tw('restTitle')}>
              {RESTS.map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={rest === s}
                  className={rest === s ? 'mg-body-welcome__option mg-body-welcome__option--active' : 'mg-body-welcome__option'}
                  onClick={() => setRest(s)}
                >
                  <strong>{tw('seconds', { n: s })}</strong>
                </button>
              ))}
            </div>
            <p className="mg-body-welcome__text">{tw('restHint')}</p>
          </section>
        </div>
      )}
      <div className="mg-card mg-profile-form__card mg-anamnesis-health">
        <h2 className="mg-anamnesis-health__title">{ta('healthTitle')}</h2>
        {HEALTH.map((k) => (
          <label key={k} className="mg-activity-form__field">
            {ta(`fields.${k}`)}
            <textarea
              className="mg-input mg-notes__input"
              rows={2}
              maxLength={1000}
              placeholder={ta(`placeholders.${k}`)}
              value={health[k] ?? ''}
              onChange={(e) => setHealth({ ...health, [k]: e.target.value })}
            />
          </label>
        ))}
        <SegmentedControl
          name="clearance"
          legend={ta('fields.clearance')}
          value={health.clearance ?? undefined}
          onChange={(v) => setHealth({ ...health, clearance: v })}
          options={[
            { value: 'YES', label: ta('clearance.YES') },
            { value: 'NO', label: ta('clearance.NO') },
            { value: 'UNKNOWN', label: ta('clearance.UNKNOWN') },
          ]}
        />
        <label className="mg-activity-form__field">
          {ta('fields.notes')}
          <textarea
            className="mg-input mg-notes__input"
            rows={3}
            maxLength={1000}
            placeholder={ta('placeholders.notes')}
            value={health.notes ?? ''}
            onChange={(e) => setHealth({ ...health, notes: e.target.value })}
          />
        </label>
      </div>
      {saved && (
        <div className="mg-profile-form__saved" role="status" aria-live="assertive">
          <CircleCheck size={44} strokeWidth={1.75} aria-hidden="true" />
          <strong>{ta('savedTitle')}</strong>
          <span>{ta('savedText', { name: coachName })}</span>
        </div>
      )}
      <div className="mg-profile-form__bar">
        {error && (
          <p className="mg-form__status mg-form__status--error" role="alert">
            {error}
          </p>
        )}
        <Button block loading={pending || saved} loadingLabel={t('common.saving')} onClick={save}>
          {ta('submit')}
        </Button>
      </div>
    </div>
  );
}
