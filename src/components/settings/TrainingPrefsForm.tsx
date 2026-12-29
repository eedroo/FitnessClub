'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { updateFitnessPrefs } from '@/actions/fitness';
import Link from '@/components/ui/Link';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { saveOptimistic } from '@/lib/settings/optimistic';
import { SettingsGroup } from './SettingsRow';
import { SettingsSwitch } from './SettingsSwitch';

const RESTS = ['60', '90', '120', '180'] as const;
const WEIGH_INS = ['OFF', 'DAILY', 'WEEKLY'] as const;
type WeighIn = (typeof WEIGH_INS)[number];

interface TrainingPrefsFormProps {
  initial: { defaultRestSec: number; restAlert: boolean; keepAwake: boolean; weighInFrequency: WeighIn };
  /** Sem o consentimento de dados de saúde o pedido de pesagem não aparece (o peso não se pode guardar). */
  hasConsent: boolean;
}

/** Definições › Durante o treino (R81): descanso por defeito, aviso no fim, ecrã aceso e pedir o peso; tudo guarda logo. */
export function TrainingPrefsForm({ initial, hasConsent }: TrainingPrefsFormProps) {
  const t = useTranslations();
  const router = useRouter();
  // R81: o descanso guardado que não é um dos quatro aparece também, como quinta opção.
  const custom = (RESTS as readonly string[]).includes(String(initial.defaultRestSec)) ? null : String(initial.defaultRestSec);
  const [rest, setRest] = useState<string>(String(initial.defaultRestSec));
  const [weighIn, setWeighIn] = useState<WeighIn>(initial.weighInFrequency);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();

  // R81: cada escolha guarda logo; se falhar, volta à anterior e diz porquê.
  const save = <T,>(next: T, prev: T, apply: (v: T) => void, patch: (v: T) => Parameters<typeof updateFitnessPrefs>[0]) =>
    start(async () => {
      setError(null);
      const err = await saveOptimistic(next, prev, apply, (v) => updateFitnessPrefs(patch(v)));
      if (err) setError(t(err));
      else router.refresh();
    });

  const restOptions = [...RESTS, ...(custom ? [custom] : [])].sort((a, b) => Number(a) - Number(b));
  return (
    <div className="mg-set-sections">
      <SettingsGroup id="settings-rest" title={t('settings.training.rest')}>
        <div className="mg-set-group__pad">
          <p className="mg-set-group__hint">{t('settings.list.restHint')}</p>
          <SegmentedControl<string>
            name="default-rest"
            hideLegend
            legend={t('settings.training.rest')}
            value={rest}
            onChange={(v) => save(v, rest, setRest, (x) => ({ defaultRestSec: Number(x) }))}
            options={restOptions.map((value) => ({ value, label: formatRest(Number(value)) }))}
          />
        </div>
      </SettingsGroup>
      <SettingsGroup id="settings-during">
        <SettingsSwitch kind="restAlert" icon="bell" label={t('fitness.welcome.alertToggle')} hint={t('settings.list.restAlertHint')} initial={initial.restAlert} />
        <SettingsSwitch kind="keepAwake" icon="sparkles" label={t('settings.list.keepAwake')} hint={t('settings.list.keepAwakeHint')} initial={initial.keepAwake} />
      </SettingsGroup>
      <SettingsGroup id="settings-weigh" title={t('settings.training.weighIn')}>
        <div className="mg-set-group__pad">
          <SegmentedControl<WeighIn>
            name="weigh-in"
            hideLegend
            legend={t('settings.training.weighIn')}
            value={weighIn}
            onChange={(v) => save(v, weighIn, setWeighIn, (x) => ({ weighInFrequency: x }))}
            options={WEIGH_INS.map((value) => ({ value, label: t(`settings.training.weighInOptions.${value}`) }))}
          />
          {!hasConsent && (
            <p className="mg-set-group__hint">
              {t('settings.list.weighInNoConsent')}{' '}
              <Link href="/settings/data#health">{t('settings.list.weighInConsentLink')}</Link>
            </p>
          )}
        </div>
      </SettingsGroup>
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
      <p className="mg-set-page__note">{t('settings.list.savedNow')}</p>
    </div>
  );
}

/** 90 → «1:30». */
function formatRest(sec: number): string {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}
