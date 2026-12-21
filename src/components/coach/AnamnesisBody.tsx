'use client';

import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Camera, X } from 'lucide-react';
import { setBeforePhoto } from '@/actions/coach';
import { grantWellbeingConsent } from '@/actions/account';
import { uploadPrivate } from '@/lib/media/upload';
import type { AnamnesisBodyValue, GoalDirection } from '@/lib/coach/anamnesis-body';
import { TextInput } from '@/components/ui/TextInput';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { GOAL_RATES } from '@/lib/body/weight';
import { formatGramsAsKg } from '@/lib/weight';
import { isAppLocale, intlLocale } from '@/i18n/locales';

const GOALS: GoalDirection[] = ['MAINTAIN', 'LOSE', 'GAIN'];
type Slot = 'front' | 'side';

/**
 * Anamnese › o teu corpo: altura, idade (ano ou idade), sexo opcional, meta de peso e as fotos do antes (de frente e
 * de lado, enviadas logo ao escolher; dá para fazer depois). Dados de saúde: sem consentimento, pede-o aqui.
 * Nas novidades da versão (sem coach): sem as fotos (`photos` omitido) e com o ritmo da meta (`rate`).
 */
export function AnamnesisBody({
  value,
  onChange,
  allowed,
  onAllowed,
  userId,
  photos,
  rate,
  self = false,
}: {
  value: AnamnesisBodyValue;
  onChange: (v: AnamnesisBodyValue) => void;
  allowed: boolean;
  onAllowed: () => void;
  userId?: string;
  photos?: { front: string | null; side: string | null };
  /** Ritmo semanal escolhido pela própria pessoa (só sem coach). */
  rate?: { value: number | null; onChange: (r: number) => void };
  /** Para a própria pessoa (novidades da versão): sem título próprio e sem falar do coach. */
  self?: boolean;
}) {
  const t = useTranslations('coach.anamnesis.body');
  const te = useTranslations();
  const tr = useTranslations('body.goal');
  const raw = useLocale();
  const loc = intlLocale(isAppLocale(raw) ? raw : 'pt-PT');
  const [shown, setShown] = useState(photos ?? { front: null, side: null });
  const [busy, setBusy] = useState<Slot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = <K extends keyof AnamnesisBodyValue>(k: K, v: AnamnesisBodyValue[K]) => onChange({ ...value, [k]: v });

  const allow = () =>
    start(async () => {
      const r = await grantWellbeingConsent();
      if (r.ok) onAllowed();
      else setError(te(r.error));
    });

  const pick = async (slot: Slot, file: File | null) => {
    setError(null);
    setBusy(slot);
    try {
      let up: { url: string; contentType: string; size: number } | null = null;
      if (file && userId) up = await uploadPrivate(file, 'PROGRESS', userId, `antes-${slot}.jpg`);
      const r = await setBeforePhoto({ slot, photo: up });
      if (!r.ok) return setError(te(r.error));
      setShown((s) => ({
        ...s,
        [slot]: file ? URL.createObjectURL(file) : null,
      }));
    } catch {
      setError(t('photoFailed'));
    } finally {
      setBusy(null);
    }
  };

  if (!allowed) {
    return (
      <section className="mg-body-welcome__step mg-anamnesis-body">
        {!self && <h2 className="mg-body-welcome__title">{t('title')}</h2>}
        <p className="mg-body-welcome__text">{t(self ? 'consentTextSelf' : 'consentText')}</p>
        {error && <p className="mg-form__status mg-form__status--error">{error}</p>}
        <Button variant="ghost" loading={pending} onClick={allow}>
          {t('consentButton')}
        </Button>
      </section>
    );
  }

  return (
    <section className="mg-body-welcome__step mg-anamnesis-body">
      {!self && (
        <>
          <h2 className="mg-body-welcome__title">{t('title')}</h2>
          <p className="mg-body-welcome__text">{t('text')}</p>
        </>
      )}

      <div className="mg-anamnesis-body__row">
        <label className="mg-activity-form__field">
          {t('height')}
          <span className="mg-anamnesis-body__unit">
            <TextInput inputMode="numeric" value={value.heightCm} placeholder="170" maxLength={3} onChange={(e) => set('heightCm', e.target.value.replace(/\D/g, ''))} />
            <span>cm</span>
          </span>
        </label>
        <label className="mg-activity-form__field">
          {value.ageMode === 'year' ? t('birthYear') : t('age')}
          <TextInput
            inputMode="numeric"
            value={value.age}
            placeholder={value.ageMode === 'year' ? '1995' : '30'}
            maxLength={value.ageMode === 'year' ? 4 : 3}
            onChange={(e) => set('age', e.target.value.replace(/\D/g, ''))}
          />
        </label>
      </div>
      <SegmentedControl
        name="ageMode"
        legend={t('ageModeLegend')}
        hideLegend
        value={value.ageMode}
        onChange={(v) => onChange({ ...value, ageMode: v, age: '' })}
        options={[
          { value: 'year', label: t('ageModes.year') },
          { value: 'age', label: t('ageModes.age') },
        ]}
      />
      <SegmentedControl
        name="sex"
        legend={t('sex')}
        value={value.sex ?? 'NONE'}
        onChange={(v) => set('sex', v === 'NONE' ? null : v)}
        options={[
          { value: 'FEMALE', label: t('sexes.FEMALE') },
          { value: 'MALE', label: t('sexes.MALE') },
          { value: 'NONE', label: t('sexes.NONE') },
        ]}
      />

      <h3 className="mg-anamnesis-body__subtitle">{t('goalTitle')}</h3>
      <div className="mg-body-welcome__options mg-body-welcome__options--list" role="radiogroup" aria-label={t('goalTitle')}>
        {GOALS.map((g) => (
          <button
            key={g}
            type="button"
            role="radio"
            aria-checked={value.goal === g}
            className={value.goal === g ? 'mg-body-welcome__option mg-body-welcome__option--active' : 'mg-body-welcome__option'}
            onClick={() => set('goal', value.goal === g ? null : g)}
          >
            <strong>{t(`goals.${g}.name`)}</strong>
            <span>{t(`goals.${g}.hint`)}</span>
          </button>
        ))}
      </div>
      {value.goal && value.goal !== 'MAINTAIN' && (
        <label className="mg-activity-form__field">
          {t('target')}
          <span className="mg-anamnesis-body__unit">
            <TextInput inputMode="decimal" value={value.targetKg} placeholder="68" maxLength={6} onChange={(e) => set('targetKg', e.target.value)} />
            <span>kg</span>
          </span>
        </label>
      )}
      {rate && value.goal && value.goal !== 'MAINTAIN' && (
        <div className="mg-goal-sheet__rates" role="radiogroup" aria-label={tr('rate')}>
          {GOAL_RATES[value.goal].map((r) => (
            <button key={r} type="button" role="radio" aria-checked={rate.value === r} className="mg-chip-toggle" onClick={() => rate.onChange(r)}>
              {tr('rateOption', { sign: value.goal === 'GAIN' ? '+' : '−', kg: formatGramsAsKg(r, loc) })}
            </button>
          ))}
        </div>
      )}

      {photos && userId && (
        <>
          <h3 className="mg-anamnesis-body__subtitle">{t('photosTitle')}</h3>
          <p className="mg-coach-hint">{t('photosText')}</p>
          <div className="mg-anamnesis-body__photos">
            {(['front', 'side'] as const).map((slot) => (
              <div key={slot} className="mg-anamnesis-body__photo">
                <label className="mg-anamnesis-body__pick">
                  {shown[slot] ? (
                    // eslint-disable-next-line @next/next/no-img-element -- link assinado ou pré-visualização local
                    <img src={shown[slot]!} alt={t(slot)} className="mg-anamnesis-body__img" />
                  ) : (
                    <span className="mg-anamnesis-body__empty">
                      <Camera size={24} aria-hidden="true" />
                      {busy === slot ? t('uploading') : t('pick')}
                    </span>
                  )}
                  <input
                    type="file"
                    className="mg-visually-hidden"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={busy !== null}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) void pick(slot, f);
                    }}
                  />
                </label>
                <span className="mg-anamnesis-body__caption">
                  {t(slot)}
                  {shown[slot] && (
                    <button type="button" className="mg-anamnesis-body__remove" disabled={busy !== null} onClick={() => void pick(slot, null)} aria-label={t('remove', { slot: t(slot) })}>
                      <X size={14} aria-hidden="true" />
                    </button>
                  )}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
