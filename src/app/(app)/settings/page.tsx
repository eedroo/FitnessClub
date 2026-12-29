import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { settingsSession } from '@/lib/settings/server';
import { AccountPanel } from '@/components/settings/AccountPanel';
import { SettingsPage } from '@/components/settings/SettingsPage';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings');
  return { title: t('title') };
}

/**
 * R81 — `/settings`: no telemóvel é a lista (vem do layout); no computador, a lista à esquerda e Conta à direita.
 * As âncoras antigas (`/settings#coach`…) seguem para a página nova no cliente (SettingsFrame).
 */
export default async function SettingsHome() {
  const s = await settingsSession();
  if (!s) redirect('/login');
  const t = await getTranslations('settings');
  return (
    <div className="mg-settings-frame__desktop-only">
      <SettingsPage title={t('sections.account')}>
        <AccountPanel data={s.data} />
      </SettingsPage>
    </div>
  );
}
