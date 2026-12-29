import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { settingsSession } from '@/lib/settings/server';
import { SettingsPage } from '@/components/settings/SettingsPage';
import { SettingsGroup } from '@/components/settings/SettingsRow';
import { FeatureRequestForm } from '@/components/feedback/FeatureRequestForm';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings.list.rows');
  return { title: t('request') };
}

/** R81 — Pedir uma funcionalidade: o formulário de sempre, na sua página. */
export default async function SettingsRequestPage() {
  const s = await settingsSession();
  if (!s) redirect('/login');
  const t = await getTranslations('settings');
  return (
    <SettingsPage title={t('list.rows.request')}>
      <SettingsGroup>
        <div className="mg-set-group__pad">
          <FeatureRequestForm />
        </div>
      </SettingsGroup>
    </SettingsPage>
  );
}
