import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { settingsSession } from '@/lib/settings/server';
import { AccountPanel } from '@/components/settings/AccountPanel';
import { SettingsPage } from '@/components/settings/SettingsPage';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings');
  return { title: t('sections.account') };
}

export default async function SettingsAccountPage() {
  const s = await settingsSession();
  if (!s) redirect('/login');
  const t = await getTranslations('settings');
  return (
    <SettingsPage title={t('sections.account')}>
      <AccountPanel data={s.data} />
    </SettingsPage>
  );
}
