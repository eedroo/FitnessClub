import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { settingsSession } from '@/lib/settings/server';
import { SettingsPage } from '@/components/settings/SettingsPage';
import { SettingsGroup } from '@/components/settings/SettingsRow';
import { LanguageChoice } from '@/components/settings/LanguageChoice';
import { TimezonePicker } from '@/components/settings/TimezonePicker';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings.list.rows');
  return { title: t('language') };
}

function supportedTimezones(current: string): string[] {
  const list = Intl.supportedValuesOf('timeZone');
  return list.includes(current) ? list : [current, ...list];
}

/** R81 — Língua e fuso: as três línguas (os textos mudam sem recarregar) e o fuso com pesquisa. */
export default async function SettingsLanguagePage() {
  const s = await settingsSession();
  if (!s?.data.user) redirect('/login');
  const t = await getTranslations('settings');
  const { user } = s.data;
  return (
    <SettingsPage title={t('list.rows.language')}>
      <SettingsGroup id="settings-lang" title={t('language')}>
        <LanguageChoice initial={user.locale} />
      </SettingsGroup>
      <SettingsGroup id="settings-tz" title={t('timezone')}>
        <TimezonePicker initial={user.timezone} timezones={supportedTimezones(user.timezone)} />
      </SettingsGroup>
    </SettingsPage>
  );
}
