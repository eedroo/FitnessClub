'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { CircleCheck, Lock } from 'lucide-react';
import { saveTrainingProfile } from '@/actions/profile';
import { saveAnamnesis } from '@/actions/coach';
import type { TrainingProfileData } from '@/lib/fitness/profile';
import type { AnamnesisHealth } from '@/lib/coach/anamnesis';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ProfileStep, type ProfileStepId } from '@/components/profile/ProfileStep';

const STEPS: ProfileStepId[] = ['goals', 'level', 'weight', 'equipment', 'focus', 'days', 'wishes'];
const HEALTH = ['injuries', 'limitations', 'conditions'] as const;

/**
 * Anamnese para o coach: o perfil de treino (as mesmas perguntas das boas-vindas) e a secção de saúde, marcada como
 * privada (só o coach vê; nunca vai para a IA). Grava as duas partes e avisa o coach.
 */
export function AnamnesisForm({
  coachName,
  initialProfile,
  initialHealth,
  weightAllowed,
}: {
  coachName: string;
  initialProfile: TrainingProfileData;
  initialHealth: AnamnesisHealth;
  weightAllowed: boolean;
}) {
  const t = useTranslations();
  const ta = useTranslations('coach.anamnesis');
  const router = useRouter();
  const [profile, setProfile] = useState(initialProfile);
  const [health, setHealth] = useState(initialHealth);
  const [weightKg, setWeightKg] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();

  const save = () =>
    start(async () => {
      setError(null);
      const p = await saveTrainingProfile({ ...profile, weightKg });
      if (!p.ok) return setError(t(p.error));
      const h = await saveAnamnesis(health);
      if (!h.ok) return setError(t(h.error));
      setSaved(true);
      setTimeout(() => {
        router.push('/corpo');
        router.refresh();
      }, 1400);
    });

  return (
    <div className="mg-profile-form">
      <p className="mg-body-welcome__text">{ta('intro', { name: coachName })}</p>
      {STEPS.map((id) => (
        <div key={id} className="mg-card mg-profile-form__card">
          <ProfileStep id={id} value={profile} onChange={setProfile} weightKg={weightKg} onWeightKg={setWeightKg} weightAllowed={weightAllowed} />
        </div>
      ))}
      <div className="mg-card mg-profile-form__card mg-anamnesis-health">
        <h2 className="mg-anamnesis-health__title">{ta('healthTitle')}</h2>
        <p className="mg-coach-hint mg-anamnesis-health__private">
          <Lock size={14} aria-hidden="true" /> {ta('healthPrivate', { name: coachName })}
        </p>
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
