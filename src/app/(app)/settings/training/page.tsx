import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { settingsSession } from '@/lib/settings/server';
import { SettingsPage } from '@/components/settings/SettingsPage';
import { TrainingPrefsForm } from '@/components/settings/TrainingPrefsForm';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings.list.rows');
  return { title: t('training') };
}

/** R81 — Durante o treino (só com `pro`; sem ele a linha não aparece e o endereço volta à lista). */
export default async function SettingsTrainingPage() {
  const s = await settingsSession();
  if (!s?.data.user) redirect('/login');
  if (!s.data.account.pro) redirect('/settings');
  const t = await getTranslations('settings');
  const { prefs, user } = s.data;
  return (
    <SettingsPage title={t('list.rows.training')}>
      <TrainingPrefsForm
        initial={{ defaultRestSec: prefs.defaultRestSec, restAlert: prefs.restAlert, keepAwake: prefs.keepAwake, weighInFrequency: prefs.weighInFrequency }}
        hasConsent={!!user.wellbeingConsentAt}
      />
    </SettingsPage>
  );
}
