import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { settingsSession } from '@/lib/settings/server';
import { SettingsPage } from '@/components/settings/SettingsPage';
import { SettingsGroup } from '@/components/settings/SettingsRow';
import { AppearanceChoice } from '@/components/settings/AppearanceChoice';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings.list.rows');
  return { title: t('appearance') };
}

/** R81 — Aparência: escolher aplica logo. */
export default async function SettingsAppearancePage() {
  const s = await settingsSession();
  if (!s?.data.user) redirect('/login');
  const t = await getTranslations('settings');
  return (
    <SettingsPage title={t('list.rows.appearance')}>
      <SettingsGroup>
        <AppearanceChoice initial={s.data.user.theme} />
      </SettingsGroup>
      <p className="mg-set-page__note">{t('list.savedNow')}</p>
    </SettingsPage>
  );
}
